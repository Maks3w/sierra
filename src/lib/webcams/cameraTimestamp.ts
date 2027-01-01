import {createHash} from 'node:crypto';
import {getCache} from '@vercel/functions';
import {resolveImagePipelineConfig, type ResolvedImageOcrConfig} from '@/config/imagePipelineConfig';
import {assessImageTimestampRecognition, isCameraTimestampRecent} from '@/lib/images/timestampAssessment';
import {extractLastModifiedTimestamp} from '@/lib/images/lastModifiedTimestampExtractor';
import {extractOcrTimestamp} from '@/lib/images/ocrTimestampExtractor';
import {
  retrieveImage,
  type RetrievedImage,
} from '@/lib/images/safeImageRetrieval';
import type {
  CameraTimestampClassification,
  CameraTimestampInfo,
  CameraTimestampSource,
  CameraTimestampUncertaintyReason,
  TimestampRecognition,
} from '@/lib/images/timestampTypes';

export type {
  CameraTimestampClassification,
  CameraTimestampInfo,
  CameraTimestampSource,
  CameraTimestampUncertaintyReason,
} from '@/lib/images/timestampTypes';
export {
  isUnavailablePlaceholderText,
  parseCameraTimeOnlyTimestamp,
  parseCameraTimestamp,
} from '@/lib/images/timestampNormalization';
export {isCameraTimestampRecent};

const timestampCache = new Map<string, {
  expiresAt: number;
  recognition: Promise<TimestampRecognition | null>;
}>();
const MAX_LOCAL_OCR_CACHE_ENTRIES = 256;
const RUNTIME_CACHE_NAMESPACE = 'navacerrada:camera-ocr:v1';
const RUNTIME_CACHE_READ_TIMEOUT_MS = 200;

const getRecognitionCacheKey = (
  providerId: string,
  ocrConfig: ResolvedImageOcrConfig,
  imageHash: string,
) => {
  const profileFingerprint = createHash('sha256').update(JSON.stringify([
    ocrConfig.profileId,
    ocrConfig.languageDataVersion,
    ocrConfig.workerCount,
    ocrConfig.workerCacheMethod,
    ocrConfig.profile,
  ])).digest('hex');
  return `${providerId}:${imageHash}:${profileFingerprint}`;
};

const isRecord = (value: unknown): value is Record<string, unknown> => (
  typeof value === 'object' && value !== null && !Array.isArray(value)
);

const isTimestampRecognition = (value: unknown): value is TimestampRecognition => {
  if (!isRecord(value) || !Array.isArray(value.completeCandidates) || !Array.isArray(value.timeOnlyCandidates)) {
    return false;
  }
  if (
    value.completeCandidates.some((candidate) => (
      !isRecord(candidate) ||
      typeof candidate.timestamp !== 'number' ||
      !Number.isFinite(candidate.timestamp) ||
      typeof candidate.reading !== 'string'
    )) ||
    value.timeOnlyCandidates.some((candidate) => (
      !isRecord(candidate) ||
      typeof candidate.time !== 'string' ||
      typeof candidate.reading !== 'string'
    ))
  ) {
    return false;
  }
  return value.outOfService === undefined || typeof value.outOfService === 'boolean';
};

const readRuntimeRecognition = async (cacheKey: string): Promise<TimestampRecognition | null> => {
  if (process.env.VERCEL !== '1') return null;

  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  try {
    const cacheRead = getCache({namespace: RUNTIME_CACHE_NAMESPACE}).get(cacheKey);
    const cached = await Promise.race([
      cacheRead,
      new Promise<null>((resolve) => {
        timeoutId = setTimeout(() => resolve(null), RUNTIME_CACHE_READ_TIMEOUT_MS);
      }),
    ]);
    return isTimestampRecognition(cached) ? cached : null;
  } catch {
    return null;
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
  }
};

const writeRuntimeRecognition = async (
  cacheKey: string,
  recognition: TimestampRecognition,
  ttlMs: number,
): Promise<void> => {
  if (process.env.VERCEL !== '1') return;

  try {
    await getCache({namespace: RUNTIME_CACHE_NAMESPACE}).set(cacheKey, recognition, {
      ttl: Math.max(1, Math.ceil(ttlMs / 1000)),
    });
  } catch {
    return;
  }
};

export const supportsCameraTimestamp = (url: URL): boolean => {
  const config = resolveImagePipelineConfig(url);
  return config?.extractor === 'ocr' && config.ocr !== null;
};

export type CameraSnapshot = RetrievedImage;

const attachLastModified = (
  timestampInfo: CameraTimestampInfo | null,
  lastModifiedHeader?: string | null,
): CameraTimestampInfo | null => {
  if (lastModifiedHeader == null) return timestampInfo;
  return timestampInfo
    ? {...timestampInfo, lastModified: lastModifiedHeader}
    : {
      timestamp: null,
      source: null,
      lastModified: lastModifiedHeader,
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: null,
    };
};

export const getCameraTimestampInfoForImage = (
  url: string,
  image: Buffer,
  lastModifiedHeader?: string | null,
  assessmentTime?: Date,
): Promise<CameraTimestampInfo | null> => {
  const parsedUrl = new URL(url);
  const pipelineConfig = resolveImagePipelineConfig(parsedUrl);
  if (!pipelineConfig) return Promise.resolve(null);

  let imageHash: string | null = null;
  const getImageHash = () => {
    imageHash ??= createHash('sha256').update(image).digest('hex');
    return imageHash;
  };
  if (
    pipelineConfig.unavailableImageHashes.length > 0 &&
    pipelineConfig.unavailableImageHashes.includes(getImageHash())
  ) {
    return Promise.resolve(attachLastModified({
      timestamp: null,
      source: null,
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: null,
      outOfService: true,
    }, lastModifiedHeader));
  }
  if (pipelineConfig.extractor === 'none') {
    return Promise.resolve(attachLastModified(null, lastModifiedHeader));
  }

  if (pipelineConfig.extractor === 'last-modified') {
    return Promise.resolve(attachLastModified(
      extractLastModifiedTimestamp(lastModifiedHeader),
      lastModifiedHeader,
    ));
  }
  const ocrConfig = pipelineConfig.ocr;
  if (!ocrConfig || !supportsCameraTimestamp(parsedUrl)) {
    return Promise.resolve(attachLastModified(null, lastModifiedHeader));
  }

  const cacheKey = getRecognitionCacheKey(pipelineConfig.providerId, ocrConfig, getImageHash());
  const now = assessmentTime ?? new Date();
  const useCache = assessmentTime === undefined;
  if (useCache) {
    for (const [key, value] of timestampCache) {
      if (value.expiresAt <= now.getTime()) timestampCache.delete(key);
    }
  }
  const cached = timestampCache.get(cacheKey);
  if (useCache && cached && cached.expiresAt > now.getTime()) {
    timestampCache.delete(cacheKey);
    timestampCache.set(cacheKey, cached);
    return cached.recognition.then((recognition) => attachLastModified(
      recognition
        ? assessImageTimestampRecognition(
          recognition,
          now,
          ocrConfig.profile.timeZone,
          pipelineConfig.freshness,
        )
        : null,
      lastModifiedHeader,
    ));
  }

  let recognition: Promise<TimestampRecognition | null>;
  recognition = (async () => {
    if (useCache) {
      const runtimeRecognition = await readRuntimeRecognition(cacheKey);
      if (runtimeRecognition) return runtimeRecognition;
    }

    const result = await extractOcrTimestamp(url, image, now, ocrConfig);
    if (useCache && result) void writeRuntimeRecognition(cacheKey, result, ocrConfig.cacheTtlMs);
    return result;
  })().then((result) => {
    if (result === null && timestampCache.get(cacheKey)?.recognition === recognition) {
      timestampCache.delete(cacheKey);
    }
    return result;
  });
  if (useCache) {
    timestampCache.set(cacheKey, {
      expiresAt: now.getTime() + ocrConfig.cacheTtlMs,
      recognition,
    });
    while (timestampCache.size > MAX_LOCAL_OCR_CACHE_ENTRIES) {
      const oldestKey = timestampCache.keys().next().value;
      if (oldestKey === undefined) break;
      timestampCache.delete(oldestKey);
    }
  }
  return recognition.then((result) => attachLastModified(
    result
      ? assessImageTimestampRecognition(
        result,
        now,
        ocrConfig.profile.timeZone,
        pipelineConfig.freshness,
      )
      : null,
    lastModifiedHeader,
  ));
};

export const getCameraSnapshot = async (
  url: string,
  headers?: Record<string, string>,
): Promise<CameraSnapshot | null> => retrieveImage(url, {headers, cacheBust: true});

export const getCameraTimestampInfo = async (
  url: string,
  headers?: Record<string, string>,
): Promise<CameraTimestampInfo | null> => {
  const parsedUrl = new URL(url);
  const pipelineConfig = resolveImagePipelineConfig(parsedUrl);
  if (!pipelineConfig) return null;
  if (pipelineConfig.extractor === 'none' && pipelineConfig.unavailableImageHashes.length === 0) return null;

  const snapshot = await getCameraSnapshot(url, headers);
  if (!snapshot) return null;

  const timestampInfo = await getCameraTimestampInfoForImage(url, snapshot.image, snapshot.lastModified);
  return timestampInfo
    ? {...timestampInfo, lastModified: snapshot.lastModified}
    : null;
};

export interface CameraFreshness {
  ageMinutes: number | null;
  capturedAt: number | null;
  lastModified?: string | null;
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
  const pipelineConfig = resolveImagePipelineConfig(new URL(url));
  if (!pipelineConfig) throw new Error(`Unknown image configuration: ${url}`);
  const capturedAt = timestampInfo?.timestamp ?? null;
  const classification = timestampInfo?.classification ?? 'assessed';
  return {
    capturedAt,
    lastModified: timestampInfo?.lastModified ?? null,
    ageMinutes: classification === 'uncertain' || capturedAt === null
      ? null
      : Math.max(0, Math.floor((now - capturedAt) / 60_000)),
    hideAfterMinutes: pipelineConfig.freshness.maxAgeMs / 60_000,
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
