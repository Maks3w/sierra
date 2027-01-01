import {createHash} from 'node:crypto';
import {
  imageOcrDefaults,
  imageTimestampDefaults,
  imageTimestampProfiles,
  resolveImagePipelineConfig,
} from '@/config/imagePipelineConfig';
import {assessImageTimestampRecognition, isCameraTimestampRecent} from '@/lib/images/timestampAssessment';
import {extractLastModifiedTimestamp} from '@/lib/images/lastModifiedTimestampExtractor';
import {extractOcrTimestamp} from '@/lib/images/ocrTimestampExtractor';
import {
  MAX_IMAGE_BYTES,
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

const getTimestampProfile = (url: URL) => {
  const profileId = resolveImagePipelineConfig(url)?.timestampProfile;
  return profileId
    ? imageTimestampProfiles[profileId as keyof typeof imageTimestampProfiles]
    : undefined;
};

export const supportsCameraTimestamp = (url: URL): boolean => (
  resolveImagePipelineConfig(url)?.extractor === 'ocr' && getTimestampProfile(url) !== undefined
);

export type CameraSnapshot = RetrievedImage;

export const MAX_CAMERA_IMAGE_BYTES = MAX_IMAGE_BYTES;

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
    return Promise.resolve({
      timestamp: null,
      source: null,
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: null,
      outOfService: true,
    });
  }
  if (pipelineConfig.extractor === 'none') return Promise.resolve(null);

  if (pipelineConfig.extractor === 'last-modified') {
    return Promise.resolve(extractLastModifiedTimestamp(lastModifiedHeader));
  }
  if (!supportsCameraTimestamp(parsedUrl)) return Promise.resolve(null);

  const cacheKey = `${url}|${getImageHash()}`;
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
        ? assessImageTimestampRecognition(
          recognition,
          now,
          pipelineConfig.timeZone,
          pipelineConfig.freshness,
        )
        : null
    ));
  }

  const recognition = extractOcrTimestamp(url, image, now).then((result) => {
    if (result === null && timestampCache.get(cacheKey)?.recognition === recognition) {
      timestampCache.delete(cacheKey);
    }
    return result;
  });
  if (useCache) {
    timestampCache.set(cacheKey, {
      expiresAt: now.getTime() + imageOcrDefaults.cacheTtlMs,
      recognition,
    });
  }
  return recognition.then((result) => (
    result
      ? assessImageTimestampRecognition(
        result,
        now,
        pipelineConfig.timeZone,
        pipelineConfig.freshness,
      )
      : null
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
    hideAfterMinutes: (
      resolveImagePipelineConfig(new URL(url))?.freshness.maxAgeMs
      ?? imageTimestampDefaults.freshness.maxAgeMs
    ) / 60_000,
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
