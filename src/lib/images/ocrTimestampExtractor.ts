import {dirname, join} from 'node:path';
import englishLanguageData from '@tesseract.js-data/eng';
import sharp from 'sharp';
import {createWorker, type PSM} from 'tesseract.js';
import type {ResolvedImageOcrConfig} from '@/config/imagePipelineConfig';
import {
  boundOcrReading,
  CAMERA_TIME_ONLY_PATTERN,
  parseCameraTimeOnlyTimestamp,
  parseCameraTimestamp,
} from './timestampNormalization';
import type {
  TimestampCandidate,
  TimestampRecognition,
  TimeOnlyCandidate,
} from './timestampTypes';

interface CropRegion {
  left: number;
  top: number;
  width: number;
  height: number;
}

const scaledRegion = (
  width: number,
  height: number,
  left: number,
  top: number,
  regionWidth: number,
  regionHeight: number,
): CropRegion => ({
  left: Math.floor(width * left),
  top: Math.floor(height * top),
  width: Math.floor(width * regionWidth),
  height: Math.floor(height * regionHeight),
});

const workerPromises = new Map<string, ReturnType<typeof createWorker>>();
let recognitionQueue: Promise<void> = Promise.resolve();

const getWorker = (config: ResolvedImageOcrConfig) => {
  const workerKey = JSON.stringify([
    config.languageDataVersion,
    config.workerCount,
    config.workerCacheMethod,
  ]);
  let workerPromise = workerPromises.get(workerKey);
  if (!workerPromise) {
    const languageDataPath = join(dirname(englishLanguageData.langPath), config.languageDataVersion);
    workerPromise = createWorker(englishLanguageData.code, config.workerCount, {
      langPath: languageDataPath,
      gzip: englishLanguageData.gzip,
      cacheMethod: config.workerCacheMethod,
    }).catch((error: unknown) => {
      workerPromises.delete(workerKey);
      throw error;
    });
    workerPromises.set(workerKey, workerPromise);
  }

  return workerPromise;
};

const recognizeImage = (
  image: Buffer,
  characterWhitelist: string,
  pageSegmentation: PSM,
  config: ResolvedImageOcrConfig,
): Promise<string> => {
  const recognition = recognitionQueue.then(async () => {
    const worker = await getWorker(config);
    await worker.setParameters({
      tessedit_char_whitelist: characterWhitelist,
      tessedit_pageseg_mode: pageSegmentation,
    });
    const {data: {text}} = await worker.recognize(image, undefined, {text: true});
    return text;
  });
  recognitionQueue = recognition.then(() => undefined, () => undefined);
  return recognition;
};

export const extractOcrTimestamp = async (
  url: string,
  imageBuffer: Buffer,
  now: Date,
  ocrConfig: ResolvedImageOcrConfig,
): Promise<TimestampRecognition | null> => {
  try {
    const {width, height} = await sharp(imageBuffer).metadata();
    const profile = ocrConfig.profile;
    const timeZone = profile.timeZone;
    if (!width || !height) {
      console.warn(`Could not locate a timestamp on the camera image: ${url}`);
      return null;
    }

    const completeCandidates: TimestampCandidate[] = [];
    const timeOnlyCandidates: TimeOnlyCandidate[] = [];
    const crops = [profile.crop, ...profile.alternateCrops];
    const preprocessPasses = profile.preprocessingPasses;
    for (const crop of crops) {
      const region = scaledRegion(width, height, ...crop);
      for (const pass of preprocessPasses) {
        const pageSegmentations = [
          profile.pageSegmentation,
          ...profile.alternatePageSegmentations,
        ];
        let imagePipeline = sharp(imageBuffer)
          .extract(region)
          .resize(
            profile.targetHeight !== null
              ? {height: profile.targetHeight}
              : {width: region.width * profile.scale},
          )
          .grayscale();
        if (pass.normalize) imagePipeline = imagePipeline.normalize();
        if (pass.threshold !== null) imagePipeline = imagePipeline.threshold(pass.threshold);
        if (pass.negate) imagePipeline = imagePipeline.negate();
        const image = await imagePipeline.png().toBuffer();
        for (const pageSegmentation of pageSegmentations) {
          const text = await recognizeImage(
            image,
            profile.characterWhitelist,
            pageSegmentation,
            ocrConfig,
          );
          const parsedTimestamp = parseCameraTimestamp(text, timeZone);
          if (parsedTimestamp) {
            completeCandidates.push({
              timestamp: parsedTimestamp.getTime(),
              reading: boundOcrReading(text),
            });
          }

          if (profile.timeOnlyFallback) {
            const timeMatch = text.match(CAMERA_TIME_ONLY_PATTERN);
            if (timeMatch && parseCameraTimeOnlyTimestamp(text, timeZone, now)) {
              timeOnlyCandidates.push({
                time: timeMatch.slice(1).filter(Boolean).join(':'),
                reading: boundOcrReading(text),
              });
            }
          }
        }
      }
    }

    if (completeCandidates.length > 0 || timeOnlyCandidates.length > 0) {
      return {completeCandidates, timeOnlyCandidates};
    }

    console.warn(`Could not read the timestamp from camera image: ${url}`);
    return null;
  } catch (error) {
    console.error('Failed to verify camera timestamp: %s', url, error);
    return null;
  }
};