import {dirname, join} from 'node:path';
import englishLanguageData from '@tesseract.js-data/eng';
import sharp from 'sharp';
import {createWorker, PSM} from 'tesseract.js';
import {
  imageOcrDefaults,
  imageTimestampDefaults,
  imageTimestampProfiles,
  resolveImagePipelineConfig,
} from '@/config/imagePipelineConfig';
import {
  boundOcrReading,
  CAMERA_TIME_ONLY_PATTERN,
  isUnavailablePlaceholderText,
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

const languageDataPath = join(
  dirname(englishLanguageData.langPath),
  imageOcrDefaults.languageDataVersion,
);
let workerPromise: ReturnType<typeof createWorker> | undefined;
let recognitionQueue: Promise<void> = Promise.resolve();

const getWorker = () => {
  if (!workerPromise) {
    workerPromise = createWorker(englishLanguageData.code, imageOcrDefaults.workerCount, {
      langPath: languageDataPath,
      gzip: englishLanguageData.gzip,
      cacheMethod: imageOcrDefaults.workerCacheMethod,
    }).then(async (worker) => {
      await worker.setParameters({
        tessedit_char_whitelist: imageOcrDefaults.characters,
        tessedit_pageseg_mode: imageOcrDefaults.defaultPageSegmentation,
      });
      return worker;
    }).catch((error: unknown) => {
      workerPromise = undefined;
      throw error;
    });
  }

  return workerPromise;
};

const recognizeImage = (
  image: Buffer,
  characterWhitelist: string,
  pageSegmentation: PSM,
): Promise<string> => {
  const recognition = recognitionQueue.then(async () => {
    const worker = await getWorker();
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

const getTimestampProfile = (url: URL) => {
  const profileId = resolveImagePipelineConfig(url)?.timestampProfile;
  return profileId
    ? imageTimestampProfiles[profileId as keyof typeof imageTimestampProfiles]
    : undefined;
};

export const extractOcrTimestamp = async (
  url: string,
  imageBuffer: Buffer,
  now: Date,
): Promise<TimestampRecognition | null> => {
  const parsedUrl = new URL(url);
  const pipelineConfig = resolveImagePipelineConfig(parsedUrl);
  const timeZone = pipelineConfig?.timeZone ?? imageTimestampDefaults.timeZone;

  try {
    const {width, height} = await sharp(imageBuffer).metadata();
    const profile = getTimestampProfile(parsedUrl);
    if (!width || !height || !profile) {
      console.warn(`Could not locate a timestamp on the camera image: ${url}`);
      return null;
    }

    const completeCandidates: TimestampCandidate[] = [];
    const timeOnlyCandidates: TimeOnlyCandidate[] = [];
    const crops = [profile.crop, ...(profile.alternateCrops ?? [])];
    const preprocessPasses = profile.preprocessingPasses ?? [
      profile.threshold,
      ...(profile.alternateThresholds ?? []),
    ].map((threshold) => ({threshold, normalize: true, negate: false}));
    for (const crop of crops) {
      const region = scaledRegion(width, height, ...crop);
      for (const pass of preprocessPasses) {
        const pageSegmentations = [
          profile.pageSegmentation,
          ...(profile.alternatePageSegmentations ?? []),
        ];
        let imagePipeline = sharp(imageBuffer)
          .extract(region)
          .resize(
            profile.targetHeight !== undefined
              ? {height: profile.targetHeight}
              : {width: region.width * profile.scale},
          )
          .grayscale();
        if (pass.normalize !== false) imagePipeline = imagePipeline.normalize();
        if (pass.threshold !== undefined) imagePipeline = imagePipeline.threshold(pass.threshold);
        if (pass.negate) imagePipeline = imagePipeline.negate();
        const image = await imagePipeline.png().toBuffer();
        for (const pageSegmentation of pageSegmentations) {
          const text = await recognizeImage(
            image,
            profile.characterWhitelist ?? imageOcrDefaults.characters,
            pageSegmentation,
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
            if (timeMatch && parseCameraTimeOnlyTimestamp(text, timeZone)) {
              timeOnlyCandidates.push({
                time: timeMatch.slice(1).filter(Boolean).join(':'),
                reading: boundOcrReading(text),
              });
            }
          }
        }
      }
    }

    const hasAcceptableTimestamp = () => completeCandidates.some((candidate) => (
      candidate.timestamp <= now.getTime() + (
        pipelineConfig?.freshness.maxFutureSkewMs ?? imageTimestampDefaults.freshness.maxFutureSkewMs
      )
    ));
    if (!hasAcceptableTimestamp() && pipelineConfig?.fullFrameOcrFallback) {
      const fullFrame = await sharp(imageBuffer)
        .resize({width: width * 3})
        .grayscale()
        .normalize()
        .png()
        .toBuffer();
      const fullFrameText = await recognizeImage(
        fullFrame,
        imageOcrDefaults.characters,
        PSM.SINGLE_BLOCK,
      );
      const fullFrameTimestamp = parseCameraTimestamp(fullFrameText, timeZone);
      if (fullFrameTimestamp) {
        completeCandidates.push({
          timestamp: fullFrameTimestamp.getTime(),
          reading: boundOcrReading(fullFrameText),
        });
      }

      if (!hasAcceptableTimestamp() && pipelineConfig.unavailablePlaceholderText) {
        const placeholderText = await recognizeImage(
          imageBuffer,
          'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',
          PSM.SPARSE_TEXT,
        );
        if (isUnavailablePlaceholderText(
          placeholderText,
          pipelineConfig.unavailablePlaceholderText,
        )) {
          console.warn(`Camera is out of service: ${url}`);
          return {
            completeCandidates,
            timeOnlyCandidates,
            outOfService: true,
          };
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