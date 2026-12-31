import {dirname, join} from 'node:path';
import englishLanguageData from '@tesseract.js-data/eng';
import {webcamConfig} from '@/config/webcamConfig';
import sharp from 'sharp';
import {createWorker} from 'tesseract.js';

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
  webcamConfig.timestamp.languageDataVersion,
);
const spanishTimeZone = new Intl.DateTimeFormat('en-GB', {
  timeZone: webcamConfig.freshness.timeZone,
  timeZoneName: 'longOffset',
});

let workerPromise: ReturnType<typeof createWorker> | undefined;
let recognitionQueue: Promise<void> = Promise.resolve();
const timestampCache = new Map<string, {
  expiresAt: number;
  timestamp: Promise<number | null>;
}>();

const getWorker = () => {
  if (!workerPromise) {
    workerPromise = createWorker(englishLanguageData.code, webcamConfig.timestamp.workerCount, {
      langPath: languageDataPath,
      gzip: englishLanguageData.gzip,
      cacheMethod: webcamConfig.timestamp.workerCacheMethod,
    }).then(async (worker) => {
      await worker.setParameters({
        tessedit_char_whitelist: webcamConfig.timestamp.ocrCharacters,
        tessedit_pageseg_mode: webcamConfig.timestamp.defaultPageSegmentation,
      });
      return worker;
    }).catch((error: unknown) => {
      workerPromise = undefined;
      throw error;
    });
  }

  return workerPromise;
};

const getTimeZoneOffset = (instant: Date): number | null => {
  const offset = spanishTimeZone.formatToParts(instant)
    .find(({type}) => type === 'timeZoneName')
    ?.value.match(/^GMT(?:(\+|-)(\d{1,2})(?::(\d{2}))?)?$/);

  if (!offset) {
    return null;
  }

  const hours = Number(offset[2] ?? 0);
  const minutes = Number(offset[3] ?? 0);
  const direction = offset[1] === '-' ? -1 : 1;
  return direction * (hours * 60 + minutes) * 60 * 1000;
};

const makeTimestamp = (
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
): Date | null => {
  const wallClock = Date.UTC(year, month - 1, day, hour, minute, second);
  const wallClockDate = new Date(wallClock);

  if (
    wallClockDate.getUTCFullYear() !== year ||
    wallClockDate.getUTCMonth() !== month - 1 ||
    wallClockDate.getUTCDate() !== day ||
    wallClockDate.getUTCHours() !== hour ||
    wallClockDate.getUTCMinutes() !== minute ||
    wallClockDate.getUTCSeconds() !== second
  ) {
    return null;
  }

  const initialOffset = getTimeZoneOffset(wallClockDate);
  if (initialOffset === null) {
    return null;
  }

  const firstEstimate = new Date(wallClock - initialOffset);
  const adjustedOffset = getTimeZoneOffset(firstEstimate);
  if (adjustedOffset === null) {
    return null;
  }

  return new Date(wallClock - adjustedOffset);
};

const ISO_TIMESTAMP = /(\d{4})\s*(?:[-/]\s*)?(\d{2})\s*(?:[-/]\s*)?(\d{2})\s+(\d{1,2})\s*:?\s*(\d{2})(?:\s*:?\s*(\d{2}))?/;
const DMY_TIMESTAMP = /(\d{2})\s*(?:[/-]\s*)?(\d{2})\s*(?:[/-]\s*)?2?(\d{4})\s+(\d{1,2})\s*:?\s*(\d{2})(?:\s*:?\s*(\d{2}))?/;

export const parseCameraTimestamp = (text: string): Date | null => {
  const isoMatch = text.match(ISO_TIMESTAMP);
  if (isoMatch) {
    const [, year, month, day, hour, minute, second = '0'] = isoMatch;
    const timestamp = makeTimestamp(
      Number(year),
      Number(month),
      Number(day),
      Number(hour),
      Number(minute),
      Number(second),
    );
    if (timestamp) return timestamp;
  }

  const dmyMatch = text.match(DMY_TIMESTAMP);
  if (!dmyMatch) {
    return null;
  }

  const [, day, month, year, hour, minute, second = '0'] = dmyMatch;
  return makeTimestamp(
    Number(year),
    Number(month),
    Number(day),
    Number(hour),
    Number(minute),
    Number(second),
  );
};

export const isCameraTimestampRecent = (timestamp: Date, now = new Date()): boolean => {
  const age = now.getTime() - timestamp.getTime();
  return age < webcamConfig.freshness.maxAgeMs &&
    age >= -webcamConfig.freshness.maxFutureSkewMs;
};

export const supportsCameraTimestamp = (url: URL): boolean => (
  Object.hasOwn(webcamConfig.timestamp.profiles, url.hostname)
);

const readTimestamp = async (url: string, headers?: Record<string, string>): Promise<number | null> => {
  const hostname = new URL(url).hostname;
  if (webcamConfig.availability.lastModifiedHosts.includes(hostname)) {
    try {
      const response = await fetch(`${url}?${Date.now()}`, {
        method: 'HEAD',
        headers,
        cache: 'no-store',
        signal: AbortSignal.timeout(webcamConfig.availability.requestTimeoutMs),
      });
      if (!response.ok) return null;

      const lastModified = response.headers.get('last-modified');
      const timestamp = lastModified ? Date.parse(lastModified) : Number.NaN;
      return Number.isFinite(timestamp) ? timestamp : null;
    } catch (error) {
      console.error(`Failed to read camera Last-Modified: ${url}`, error);
      return null;
    }
  }

  try {
    const response = await fetch(`${url}?${Date.now()}`, {
      headers,
      cache: 'no-store',
      signal: AbortSignal.timeout(webcamConfig.timestamp.fetchTimeoutMs),
    });

    if (!response.ok) {
      console.warn(`Camera returned HTTP ${response.status}: ${url}`);
      return null;
    }

    const lastModified = response.headers.get('last-modified');
    const lastModifiedTime = lastModified ? Date.parse(lastModified) : Number.NaN;
    const imageBuffer = Buffer.from(await response.arrayBuffer());
    const {width, height} = await sharp(imageBuffer).metadata();
    const profile = webcamConfig.timestamp.profiles[new URL(url).hostname];
    if (!width || !height || !profile) {
      console.warn(`Could not locate a timestamp on the camera image: ${url}`);
      return null;
    }

    const region = scaledRegion(width, height, ...profile.crop);
    let imagePipeline = sharp(imageBuffer)
      .extract(region)
      .resize({width: region.width * profile.scale})
      .grayscale()
      .normalize();
    if (profile.threshold !== undefined) {
      imagePipeline = imagePipeline.threshold(profile.threshold);
    }
    const image = await imagePipeline.png().toBuffer();
    const worker = await getWorker();
    const recognition = recognitionQueue.then(async () => {
      const worker = await getWorker();
      await worker.setParameters({
        tessedit_char_whitelist: webcamConfig.timestamp.ocrCharacters,
        tessedit_pageseg_mode: profile.pageSegmentation,
      });
      return worker.recognize(image, undefined, {text: true});
    });
    recognitionQueue = recognition.then(() => undefined, () => undefined);
    const {data: {text}} = await recognition;
    const timestamp = parseCameraTimestamp(text);

    if (!timestamp) {
      if (Number.isFinite(lastModifiedTime)) {
        console.warn(`Falling back to Last-Modified for camera timestamp: ${url}`);
        return lastModifiedTime;
      }

      console.warn(`Could not read the timestamp from camera image: ${url}`);
      return null;
    }

    return timestamp.getTime();
  } catch (error) {
    console.error(`Failed to verify camera timestamp: ${url}`, error);
    return null;
  }
};

export const getCameraTimestamp = (
  url: string,
  headers?: Record<string, string>,
): Promise<number | null> => {
  const parsedUrl = new URL(url);
  if (
    !supportsCameraTimestamp(parsedUrl) &&
    !webcamConfig.availability.lastModifiedHosts.includes(parsedUrl.hostname)
  ) {
    return Promise.resolve(null);
  }

  const now = Date.now();
  const cacheKey = `${url}|${headers?.Referer ?? ''}`;
  const cached = timestampCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.timestamp;
  }

  const timestamp = readTimestamp(url, headers);
  timestampCache.set(cacheKey, {
    expiresAt: now + webcamConfig.timestamp.cacheTtlMs,
    timestamp,
  });
  return timestamp;
};

export const getCameraAgeMinutes = async (
  url: string,
  headers?: Record<string, string>,
  now = Date.now(),
): Promise<number | null> => {
  const timestamp = await getCameraTimestamp(url, headers);
  if (timestamp === null) return null;

  return Math.max(0, Math.floor((now - timestamp) / 60_000));
};
