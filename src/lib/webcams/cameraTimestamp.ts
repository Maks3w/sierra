import {createHash} from 'node:crypto';
import {dirname, join} from 'node:path';
import englishLanguageData from '@tesseract.js-data/eng';
import sharp from 'sharp';
import {createWorker, PSM} from 'tesseract.js';
import places from '@/config/placesConfig';
import {webcamConfig} from '@/config/webcamConfig';
import {getDynamicCameraUrlPattern} from './cameraUrl';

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
let workerPromise: ReturnType<typeof createWorker> | undefined;
let recognitionQueue: Promise<void> = Promise.resolve();
interface TimestampCandidate {
  timestamp: number;
  reading: string;
}

interface TimeOnlyCandidate {
  time: string;
  reading: string;
}

interface TimestampRecognition {
  completeCandidates: TimestampCandidate[];
  timeOnlyCandidates: TimeOnlyCandidate[];
  outOfService?: boolean;
}

const timestampCache = new Map<string, {
  expiresAt: number;
  recognition: Promise<TimestampRecognition | null>;
}>();

export type CameraTimestampSource = 'ocr' | 'ocr-time-only' | 'last-modified';
export type CameraTimestampClassification = 'assessed' | 'uncertain';
export type CameraTimestampUncertaintyReason =
  | 'conflicting-readings'
  | 'single-component'
  | 'very-old'
  | 'time-only';

export interface CameraTimestampInfo {
  timestamp: number | null;
  source: CameraTimestampSource | null;
  classification: CameraTimestampClassification;
  uncertaintyReason: CameraTimestampUncertaintyReason | null;
  ocrReading: string | null;
  ocrTime?: string;
  outOfService?: boolean;
}

const webcamsByUrl = new Map(
  places.flatMap(({webcams}) => webcams).map((webcam) => {
    const url = new URL(webcam.url);
    return [`${url.hostname}${url.pathname}`, webcam] as const;
  }),
);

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

const getTimeZoneOffset = (instant: Date, timeZone: string): number | null => {
  const offset = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    timeZoneName: 'longOffset',
  }).formatToParts(instant)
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

interface LocalDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const getLocalDateParts = (instant: Date, timeZone: string): LocalDateParts | null => {
  const dateParts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const getPart = (type: keyof LocalDateParts) => (
    Number(dateParts.find((part) => part.type === type)?.value)
  );
  const parts: LocalDateParts = {
    year: getPart('year'),
    month: getPart('month'),
    day: getPart('day'),
    hour: getPart('hour'),
    minute: getPart('minute'),
    second: getPart('second'),
  };

  return Object.values(parts).every(Number.isFinite) ? parts : null;
};

const getValidLocalTimestamps = (
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timeZone: string,
): Date[] => {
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
    return [];
  }

  const initialOffset = getTimeZoneOffset(wallClockDate, timeZone);
  if (initialOffset === null) {
    return [];
  }

  const firstEstimate = new Date(wallClock - initialOffset);
  const offsets = [
    initialOffset,
    getTimeZoneOffset(firstEstimate, timeZone),
    getTimeZoneOffset(new Date(firstEstimate.getTime() - 3 * 60 * 60 * 1000), timeZone),
    getTimeZoneOffset(new Date(firstEstimate.getTime() + 3 * 60 * 60 * 1000), timeZone),
  ].filter((offset): offset is number => offset !== null);
  return [...new Set(offsets)]
    .map((offset) => new Date(wallClock - offset))
    .filter((timestamp) => {
      const localParts = getLocalDateParts(timestamp, timeZone);
      return localParts?.year === year &&
        localParts.month === month &&
        localParts.day === day &&
        localParts.hour === hour &&
        localParts.minute === minute &&
        localParts.second === second;
    })
    .sort((a, b) => a.getTime() - b.getTime());
};

const makeTimestamp = (
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timeZone: string,
): Date | null => (
  getValidLocalTimestamps(year, month, day, hour, minute, second, timeZone).at(-1) ?? null
);

const ISO_TIMESTAMP = /(?<!\d)(\d{4})\s*(?:[-/]\s*)?(\d{2})\s*(?:[-/]\s*)?(\d{2})\s+(\d{1,2})\s*:?\s*(\d{2})(?:\s*:?\s*(\d{2}))?(?![\d:])/;
const OCR_DMY_TIMESTAMP_WITH_NOISY_SEPARATOR = /(?<!\d)(\d{2})\d(\d{2})\s*[-/]\s*(\d{4})\s+(\d{1,2})\s*:?\s*(\d{2})(?:\s*:?\s*(\d{2}))?(?![\d:])/;
const DMY_TIMESTAMP = /(?<!\d)(\d{2})\s*(?:[/-]\s*)?(\d{2})\s*(?:[/-]\s*)?2?(\d{4})\s+(\d{1,2})\s*:?\s*(\d{2})(?:\s*:?\s*(\d{2}))?(?![\d:])/;
const TIME_ONLY = /(?<!\d)(\d{1,2})\s*:\s*(\d{2})(?:\s*:\s*(\d{2}))?(?![\d:])/;

const hasAmbiguousTrailingDigits = (
  text: string,
  match: RegExpMatchArray,
  second: string | undefined,
): boolean => {
  if (match.index === undefined) return false;
  const trailing = text.slice(match.index + match[0].length);
  if (!/^\s+\d/.test(trailing)) return false;
  if (second === undefined) return true;
  // Reject space-separated seconds without a colon when more digits immediately follow
  return new RegExp(`\\s+${second}$`).test(match[0]);
};

export const parseCameraTimestamp = (
  text: string,
  timeZone: string = webcamConfig.freshness.timeZone,
): Date | null => {
  const isoMatch = text.match(ISO_TIMESTAMP);
  if (isoMatch) {
    const [, year, month, day, hour, minute, rawSecond] = isoMatch;
    if (!hasAmbiguousTrailingDigits(text, isoMatch, rawSecond)) {
      const second = rawSecond ?? '0';
      const timestamp = makeTimestamp(
        Number(year),
        Number(month),
        Number(day),
        Number(hour),
        Number(minute),
        Number(second) <= 59 ? Number(second) : 0,
        timeZone,
      );
      if (timestamp) return timestamp;
    }
  }

  const noisyDmyMatch = text.match(OCR_DMY_TIMESTAMP_WITH_NOISY_SEPARATOR);
  if (noisyDmyMatch) {
    const [, day, month, year, hour, minute, rawSecond] = noisyDmyMatch;
    if (!hasAmbiguousTrailingDigits(text, noisyDmyMatch, rawSecond)) {
      const second = rawSecond ?? '0';
      const timestamp = makeTimestamp(
        Number(year),
        Number(month),
        Number(day),
        Number(hour),
        Number(minute),
        Number(second) <= 59 ? Number(second) : 0,
        timeZone,
      );
      if (timestamp) return timestamp;
    }
  }

  const dmyMatch = text.match(DMY_TIMESTAMP);
  if (!dmyMatch) {
    return null;
  }

  const [, day, month, year, hour, minute, rawSecond] = dmyMatch;
  if (hasAmbiguousTrailingDigits(text, dmyMatch, rawSecond)) {
    return null;
  }
  const second = rawSecond ?? '0';
  return makeTimestamp(
    Number(year),
    Number(month),
    Number(day),
    Number(hour),
    Number(minute),
    Number(second) <= 59 ? Number(second) : 0,
    timeZone,
  );
};

export const parseCameraTimeOnlyTimestamp = (
  text: string,
  timeZone: string = webcamConfig.freshness.timeZone,
  now = new Date(),
): Date | null => {
  const match = text.match(TIME_ONLY);
  if (!match) return null;

  const [, hour, minute, second = '0'] = match;
  const dateParts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const getPart = (type: 'year' | 'month' | 'day') => (
    Number(dateParts.find((part) => part.type === type)?.value)
  );
  const year = getPart('year');
  const month = getPart('month');
  const day = getPart('day');
  if (![year, month, day].every(Number.isFinite)) return null;

  const localDate = Date.UTC(year, month - 1, day);
  const candidates = [-1, 0, 1]
    .map((dayOffset) => {
      const candidateDate = new Date(localDate + dayOffset * 24 * 60 * 60 * 1000);
      return makeTimestamp(
        candidateDate.getUTCFullYear(),
        candidateDate.getUTCMonth() + 1,
        candidateDate.getUTCDate(),
        Number(hour),
        Number(minute),
        Number(second),
        timeZone,
      );
    })
    .filter((candidate): candidate is Date => candidate !== null);

  return candidates.reduce<Date | null>((closest, candidate) => (
    closest === null ||
    Math.abs(candidate.getTime() - now.getTime()) < Math.abs(closest.getTime() - now.getTime())
      ? candidate
      : closest
  ), null);
};

export const isUnavailablePlaceholderText = (text: string, phrase: string): boolean => {
  const normalize = (value: string) => value.normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
  const normalizedPhrase = normalize(phrase);
  return normalizedPhrase.length > 0 && normalize(text).includes(normalizedPhrase);
};

export const isCameraTimestampRecent = (timestamp: Date, now = new Date()): boolean => {
  const age = now.getTime() - timestamp.getTime();
  return age < webcamConfig.freshness.maxAgeMs &&
    age >= -webcamConfig.freshness.maxFutureSkewMs;
};

const hasSingleComponentCorrection = (
  timestamp: Date,
  now: Date,
  timeZone: string,
): boolean => {
  const timestampParts = getLocalDateParts(timestamp, timeZone);
  if (!timestampParts) return false;

  const windowStart = now.getTime() - webcamConfig.freshness.maxAgeMs;
  const windowEnd = now.getTime() + webcamConfig.freshness.maxFutureSkewMs;
  const components: (keyof LocalDateParts)[] = [
    'year',
    'month',
    'day',
    'hour',
    'minute',
    'second',
  ];
  const plausibleValues = Object.fromEntries(
    components.map((component) => [component, new Set<number>()]),
  ) as Record<keyof LocalDateParts, Set<number>>;

  for (let instant = windowStart; instant <= windowEnd; instant += 60_000) {
    const parts = getLocalDateParts(new Date(instant), timeZone);
    if (parts) {
      for (const component of components) plausibleValues[component].add(parts[component]);
    }
  }
  const endParts = getLocalDateParts(new Date(windowEnd), timeZone);
  if (endParts) {
    for (const component of components) plausibleValues[component].add(endParts[component]);
  }
  for (let second = 0; second < 60; second += 1) {
    plausibleValues.second.add(second);
  }

  for (const component of components) {
    for (const value of plausibleValues[component]) {
      if (value === timestampParts[component]) continue;
      const correctedParts = {...timestampParts, [component]: value};
      const correctedTimestamps = getValidLocalTimestamps(
        correctedParts.year,
        correctedParts.month,
        correctedParts.day,
        correctedParts.hour,
        correctedParts.minute,
        correctedParts.second,
        timeZone,
      );
      if (correctedTimestamps.some((candidate) => isCameraTimestampRecent(candidate, now))) {
        return true;
      }
    }
  }

  return false;
};

const getBoundedOcrReading = (reading: string): string => reading.trim().slice(0, 120);

const groupTimestampCandidates = (candidates: TimestampCandidate[]): TimestampCandidate[][] => {
  const groups: TimestampCandidate[][] = [];
  for (const candidate of [...candidates].sort((a, b) => (
    a.timestamp - b.timestamp || a.reading.localeCompare(b.reading)
  ))) {
    const group = groups.at(-1);
    if (group && candidate.timestamp - group[0].timestamp <= 60_000) {
      group.push(candidate);
    } else {
      groups.push([candidate]);
    }
  }
  return groups;
};

const getMostRepeatedCandidate = (candidates: TimestampCandidate[]): TimestampCandidate => {
  const counts = new Map<number, number>();
  for (const candidate of candidates) {
    counts.set(candidate.timestamp, (counts.get(candidate.timestamp) ?? 0) + 1);
  }
  return [...candidates].sort((a, b) => (
    (counts.get(b.timestamp) ?? 0) - (counts.get(a.timestamp) ?? 0) ||
    a.timestamp - b.timestamp ||
    a.reading.localeCompare(b.reading)
  ))[0];
};

const getMostRepeatedTimeOnlyCandidate = (
  candidates: TimeOnlyCandidate[],
): TimeOnlyCandidate => {
  const counts = new Map<string, number>();
  for (const candidate of candidates) {
    counts.set(candidate.time, (counts.get(candidate.time) ?? 0) + 1);
  }
  return [...candidates].sort((a, b) => (
    (counts.get(b.time) ?? 0) - (counts.get(a.time) ?? 0) ||
    a.time.localeCompare(b.time) ||
    a.reading.localeCompare(b.reading)
  ))[0];
};

const assessTimestampRecognition = (
  recognition: TimestampRecognition,
  now: Date,
  timeZone: string,
): CameraTimestampInfo | null => {
  if (recognition.outOfService) {
    return {
      timestamp: null,
      source: null,
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: null,
      outOfService: true,
    };
  }

  if (recognition.completeCandidates.length > 0) {
    const maxPlausibleFutureMs = now.getTime() + webcamConfig.freshness.veryOldThresholdMs;
    const plausibleCandidates = recognition.completeCandidates.filter(
      (candidate) => candidate.timestamp <= maxPlausibleFutureMs,
    );
    const candidatesToAssess = plausibleCandidates.length > 0
      ? plausibleCandidates
      : recognition.completeCandidates;
    const groups = groupTimestampCandidates(candidatesToAssess);
    const selectedGroup = [...groups].sort((a, b) => (
      b.length - a.length || a[0].timestamp - b[0].timestamp
    ))[0];
    const selected = getMostRepeatedCandidate(selectedGroup);
    if (
      groups.length === 1 &&
      selected.timestamp > now.getTime() + webcamConfig.freshness.maxFutureSkewMs
    ) {
      return null;
    }
    const selectedTimestamp = new Date(selected.timestamp);
    let uncertaintyReason: CameraTimestampUncertaintyReason | null = null;

    if (groups.length > 1) {
      uncertaintyReason = 'conflicting-readings';
    } else if (
      !isCameraTimestampRecent(selectedTimestamp, now) &&
      hasSingleComponentCorrection(selectedTimestamp, now, timeZone)
    ) {
      uncertaintyReason = 'single-component';
    } else if (
      now.getTime() - selected.timestamp > webcamConfig.freshness.veryOldThresholdMs
    ) {
      uncertaintyReason = 'very-old';
    }

    return {
      timestamp: selected.timestamp,
      source: 'ocr',
      classification: uncertaintyReason ? 'uncertain' : 'assessed',
      uncertaintyReason,
      ocrReading: getBoundedOcrReading(selected.reading),
    };
  }

  if (recognition.timeOnlyCandidates.length > 0) {
    const selected = getMostRepeatedTimeOnlyCandidate(recognition.timeOnlyCandidates);
    return {
      timestamp: null,
      source: 'ocr-time-only',
      classification: 'uncertain',
      uncertaintyReason: 'time-only',
      ocrReading: getBoundedOcrReading(selected.reading),
      ocrTime: selected.time,
    };
  }

  return null;
};

const getTimestampProfile = (url: URL) => {
  const urlKey = `${url.hostname}${url.pathname}`;
  const webcam = webcamsByUrl.get(urlKey);
  const dynamicPattern = getDynamicCameraUrlPattern(url);
  const category = webcam?.timestampCategory
    ?? (webcam && webcamConfig.timestamp.providerCategories[webcam.providerName])
    ?? webcamConfig.timestamp.resourceCategories[urlKey]
    ?? dynamicPattern?.timestampCategory;
  return category ? webcamConfig.timestamp.categories[category] : undefined;
};

export const supportsCameraTimestamp = (url: URL): boolean => (
  getTimestampProfile(url) !== undefined
);

const readTimestampFromImage = async (
  url: string,
  imageBuffer: Buffer,
  now: Date,
): Promise<TimestampRecognition | null> => {
  const parsedUrl = new URL(url);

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
        if (pass.normalize !== false) {
          imagePipeline = imagePipeline.normalize();
        }
        if (pass.threshold !== undefined) {
          imagePipeline = imagePipeline.threshold(pass.threshold);
        }
        if (pass.negate) {
          imagePipeline = imagePipeline.negate();
        }
        const image = await imagePipeline.png().toBuffer();
        for (const pageSegmentation of pageSegmentations) {
          const text = await recognizeImage(
            image,
            profile.characterWhitelist ?? webcamConfig.timestamp.ocrCharacters,
            pageSegmentation,
          );
          const parsedTimestamp = parseCameraTimestamp(text, profile.timeZone);
          if (parsedTimestamp) {
            completeCandidates.push({
              timestamp: parsedTimestamp.getTime(),
              reading: getBoundedOcrReading(text),
            });
          }

          if (profile.timeOnlyFallback) {
            const timeMatch = text.match(TIME_ONLY);
            if (timeMatch && parseCameraTimeOnlyTimestamp(text, profile.timeZone)) {
              timeOnlyCandidates.push({
                time: timeMatch.slice(1).filter(Boolean).join(':'),
                reading: getBoundedOcrReading(text),
              });
            }
          }
        }
      }
    }

    const hasAcceptableTimestamp = () => completeCandidates.some((candidate) => (
      candidate.timestamp <= now.getTime() + webcamConfig.freshness.maxFutureSkewMs
    ));
    const dynamicPattern = getDynamicCameraUrlPattern(parsedUrl);
    if (!hasAcceptableTimestamp() && dynamicPattern?.fullFrameOcrFallback) {
      const fullFrame = await sharp(imageBuffer)
        .resize({width: width * 3})
        .grayscale()
        .normalize()
        .png()
        .toBuffer();
      const fullFrameText = await recognizeImage(
        fullFrame,
        webcamConfig.timestamp.ocrCharacters,
        PSM.SINGLE_BLOCK,
      );
      const fullFrameTimestamp = parseCameraTimestamp(fullFrameText, profile.timeZone);
      if (fullFrameTimestamp) {
        completeCandidates.push({
          timestamp: fullFrameTimestamp.getTime(),
          reading: getBoundedOcrReading(fullFrameText),
        });
      }

      if (!hasAcceptableTimestamp() && dynamicPattern.unavailablePlaceholderText) {
        const placeholderText = await recognizeImage(
          imageBuffer,
          'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',
          PSM.SPARSE_TEXT,
        );
        if (isUnavailablePlaceholderText(
          placeholderText,
          dynamicPattern.unavailablePlaceholderText,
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

export interface CameraSnapshot {
  image: Buffer;
  contentType: string;
  lastModified: string | null;
}

export const MAX_CAMERA_IMAGE_BYTES = 10 * 1024 * 1024;

export const getCameraTimestampInfoForImage = (
  url: string,
  image: Buffer,
  lastModifiedHeader?: string | null,
  assessmentTime?: Date,
): Promise<CameraTimestampInfo | null> => {
  const parsedUrl = new URL(url);
  if (
    !supportsCameraTimestamp(parsedUrl) &&
    !webcamConfig.availability.lastModifiedHosts.includes(parsedUrl.hostname)
  ) {
    return Promise.resolve(null);
  }

  if (webcamConfig.availability.lastModifiedHosts.includes(parsedUrl.hostname)) {
    const timestamp = lastModifiedHeader ? Date.parse(lastModifiedHeader) : Number.NaN;
    return Promise.resolve(Number.isFinite(timestamp)
      ? {
        timestamp,
        source: 'last-modified',
        classification: 'assessed',
        uncertaintyReason: null,
        ocrReading: null,
      }
      : null);
  }

  const imageHash = createHash('sha256').update(image).digest('hex');
  const cacheKey = `${url}|${imageHash}`;
  const now = assessmentTime ?? new Date();
  const useCache = assessmentTime === undefined;
  if (useCache) {
    for (const [key, value] of timestampCache) {
      if (value.expiresAt <= now.getTime()) timestampCache.delete(key);
    }
  }
  const cached = timestampCache.get(cacheKey);
  if (useCache && cached && cached.expiresAt > now.getTime()) {
    return cached.recognition.then((recognition) => (
      recognition
        ? assessTimestampRecognition(
          recognition,
          now,
          getTimestampProfile(parsedUrl)?.timeZone ?? webcamConfig.freshness.timeZone,
        )
        : null
    ));
  }

  const recognition = readTimestampFromImage(url, image, now).then((result) => {
    if (result === null && timestampCache.get(cacheKey)?.recognition === recognition) {
      timestampCache.delete(cacheKey);
    }
    return result;
  });
  if (useCache) {
    timestampCache.set(cacheKey, {
      expiresAt: now.getTime() + webcamConfig.timestamp.cacheTtlMs,
      recognition,
    });
  }
  return recognition.then((result) => (
    result
      ? assessTimestampRecognition(
        result,
        now,
        getTimestampProfile(parsedUrl)?.timeZone ?? webcamConfig.freshness.timeZone,
      )
      : null
  ));
};

export const getCameraSnapshot = async (
  url: string,
  headers?: Record<string, string>,
): Promise<CameraSnapshot | null> => {
  const requestUrl = new URL(url);
  requestUrl.searchParams.set('t', String(Date.now()));
  try {
    const response = await fetch(requestUrl, {
      headers,
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(webcamConfig.timestamp.fetchTimeoutMs),
    });
    if (!response.ok) {
      console.warn(`Camera returned HTTP ${response.status}: ${url}`);
      return null;
    }

    const contentLength = Number(response.headers.get('content-length'));
    if (Number.isFinite(contentLength) && contentLength > MAX_CAMERA_IMAGE_BYTES) {
      console.warn(`Camera image exceeds the maximum size: ${url}`);
      return null;
    }

    const reader = response.body?.getReader();
    if (!reader) return null;
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    try {
      while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        totalBytes += value.byteLength;
        if (totalBytes > MAX_CAMERA_IMAGE_BYTES) {
          await reader.cancel();
          console.warn(`Camera image exceeds the maximum size: ${url}`);
          return null;
        }
        chunks.push(Buffer.from(value));
      }
    } finally {
      reader.releaseLock();
    }

    const responseContentType = response.headers.get('content-type');
    return {
      image: Buffer.concat(chunks, totalBytes),
      contentType: responseContentType?.startsWith('image/') ? responseContentType : 'image/jpeg',
      lastModified: response.headers.get('last-modified'),
    };
  } catch (error) {
    console.error('Failed to fetch camera snapshot: %s', url, error);
    return null;
  }
};

export const getCameraTimestampInfo = async (
  url: string,
  headers?: Record<string, string>,
): Promise<CameraTimestampInfo | null> => {
  const parsedUrl = new URL(url);
  if (
    !supportsCameraTimestamp(parsedUrl) &&
    !webcamConfig.availability.lastModifiedHosts.includes(parsedUrl.hostname)
  ) {
    return null;
  }

  const snapshot = await getCameraSnapshot(url, headers);
  return snapshot
    ? getCameraTimestampInfoForImage(url, snapshot.image, snapshot.lastModified)
    : null;
};

export interface CameraFreshness {
  ageMinutes: number | null;
  capturedAt: number | null;
  hideAfterMinutes: number;
  captureSource: CameraTimestampSource | null;
  classification: CameraTimestampClassification;
  uncertaintyReason: CameraTimestampUncertaintyReason | null;
  ocrReading: string | null;
  ocrTime: string | null;
  outOfService: boolean;
}

export const getCameraFreshness = async (
  url: string,
  headers?: Record<string, string>,
  now = Date.now(),
): Promise<CameraFreshness> => {
  const timestampInfo = await getCameraTimestampInfo(url, headers);
  const capturedAt = timestampInfo?.timestamp ?? null;
  const classification = timestampInfo?.classification ?? 'assessed';
  return {
    capturedAt,
    ageMinutes: classification === 'uncertain' || capturedAt === null
      ? null
      : Math.max(0, Math.floor((now - capturedAt) / 60_000)),
    hideAfterMinutes: webcamConfig.freshness.maxAgeMs / 60_000,
    captureSource: timestampInfo?.source ?? null,
    classification,
    uncertaintyReason: timestampInfo?.uncertaintyReason ?? null,
    ocrReading: timestampInfo?.ocrReading ?? null,
    ocrTime: timestampInfo?.ocrTime ?? null,
    outOfService: timestampInfo?.outOfService ?? false,
  };
};

export const getCameraAgeMinutes = async (
  url: string,
  headers?: Record<string, string>,
  now = Date.now(),
): Promise<number | null> => (
  (await getCameraFreshness(url, headers, now)).ageMinutes
);
