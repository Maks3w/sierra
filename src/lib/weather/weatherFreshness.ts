import {getCameraTimestampInfo} from '@/lib/webcams/cameraTimestamp';
import {imageTimestampDefaults, resolveImagePipelineConfig} from '@/config/imagePipelineConfig';
import {isImageTimestampRecent} from '@/lib/images/timestampAssessment';
import type {
  ImageTimestampClassification,
  ImageTimestampSource,
  ImageTimestampUncertaintyReason,
} from '@/lib/images/timestampTypes';

const HOUR_MS = 60 * 60 * 1000;
const COTOS_WARNING_MAX_AGE_MS = 12 * HOUR_MS;

export type WeatherImageFreshnessStatus = 'fresh' | 'warning' | 'frozen' | 'unknown';

export interface WeatherImageFreshness {
  status: WeatherImageFreshnessStatus;
  ageMinutes: number | null;
  capturedAt: number | null;
  lastModified?: string | null;
  captureSource: ImageTimestampSource | null;
  classification: ImageTimestampClassification;
  uncertaintyReason: ImageTimestampUncertaintyReason | null;
  ocrReading: string | null;
  ocrTime: string | null;
  checkedAt: number;
  freshUntilMinutes: number;
  hideAfterMinutes: number;
}

export const getWeatherImageFreshness = async (
  url: string,
  headers: Record<string, string> | undefined,
  placeName: string,
  now?: number,
): Promise<WeatherImageFreshness> => {
  const timestampInfo = await getCameraTimestampInfo(url, headers);
  const checkedAt = now ?? Date.now();
  const freshness = resolveImagePipelineConfig(new URL(url))?.freshness
    ?? imageTimestampDefaults.freshness;
  const freshnessMinutes = freshness.maxAgeMs / 60_000;
  const freshUntilMinutes = freshnessMinutes - 1;
  const hideAfterMinutes = placeName === 'Cotos'
    ? COTOS_WARNING_MAX_AGE_MS / 60_000 + 1
    : freshnessMinutes;
  const classification = timestampInfo?.classification ?? 'assessed';
  const uncertaintyReason = timestampInfo?.uncertaintyReason ?? null;
  const ocrReading = timestampInfo?.ocrReading ?? null;
  const captureSource = timestampInfo?.source ?? null;
  const ocrTime = timestampInfo?.ocrTime ?? null;
  if (
    timestampInfo === null ||
    timestampInfo.timestamp === null ||
    classification === 'uncertain'
  ) {
    return {
      status: 'unknown',
      ageMinutes: null,
      capturedAt: timestampInfo?.timestamp ?? null,
      ...(timestampInfo?.lastModified ? {lastModified: timestampInfo.lastModified} : {}),
      captureSource,
      classification,
      uncertaintyReason,
      ocrReading,
      ocrTime,
      checkedAt,
      freshUntilMinutes,
      hideAfterMinutes,
    };
  }

  const timestamp = timestampInfo.timestamp;
  const ageMs = checkedAt - timestamp;
  const ageMinutes = Math.max(0, Math.floor(ageMs / 60_000));
  if (isImageTimestampRecent(new Date(timestamp), new Date(checkedAt), freshness)) {
    return {
      status: 'fresh',
      ageMinutes,
      capturedAt: timestamp,
      ...(timestampInfo.lastModified ? {lastModified: timestampInfo.lastModified} : {}),
      captureSource,
      classification,
      uncertaintyReason,
      ocrReading,
      ocrTime,
      checkedAt,
      freshUntilMinutes,
      hideAfterMinutes,
    };
  }

  if (placeName === 'Cotos' && ageMs >= 0 && ageMs <= COTOS_WARNING_MAX_AGE_MS) {
    return {
      status: 'warning',
      ageMinutes,
      capturedAt: timestamp,
      ...(timestampInfo.lastModified ? {lastModified: timestampInfo.lastModified} : {}),
      captureSource,
      classification,
      uncertaintyReason,
      ocrReading,
      ocrTime,
      checkedAt,
      freshUntilMinutes,
      hideAfterMinutes,
    };
  }

  return {
    status: 'frozen',
    ageMinutes,
    capturedAt: timestamp,
    ...(timestampInfo.lastModified ? {lastModified: timestampInfo.lastModified} : {}),
    captureSource,
    classification,
    uncertaintyReason,
    ocrReading,
    ocrTime,
    checkedAt,
    freshUntilMinutes,
    hideAfterMinutes,
  };
};