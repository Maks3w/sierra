import {getCameraTimestampInfo} from '@/lib/webcams/cameraTimestamp';
import {resolveImagePipelineConfig} from '@/config/imagePipelineConfig';
import {isImageTimestampRecent} from '@/lib/images/timestampAssessment';
import type {
  ImageTimestampClassification,
  ImageTimestampSource,
  ImageTimestampUncertaintyReason,
} from '@/lib/images/timestampTypes';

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
  refreshIntervalMinutes: number;
  providerDelayMinutes: number;
  refreshGraceMinutes: number;
  freshUntilMinutes: number;
  hideAfterMinutes: number;
}

export const getWeatherImageFreshness = async (
  url: string,
  headers: Record<string, string> | undefined,
  now?: number,
): Promise<WeatherImageFreshness> => {
  const timestampInfo = await getCameraTimestampInfo(url, headers);
  const checkedAt = now ?? Date.now();
  const pipelineConfig = resolveImagePipelineConfig(new URL(url));
  if (!pipelineConfig) throw new Error(`Unknown image configuration: ${url}`);
  const freshness = pipelineConfig.freshness;
  const refreshGraceMinutes = freshness.refreshGraceMinutes;
  const freshnessWithGrace = {
    ...freshness,
    maxAgeMs: freshness.maxAgeMs + refreshGraceMinutes * 60_000,
  };
  const effectiveFreshnessMinutes = freshnessWithGrace.maxAgeMs / 60_000;
  const freshUntilMinutes = Math.ceil(effectiveFreshnessMinutes) - 1;
  const hideAfterMinutes = Math.max(
    freshness.warningUntilMinutes === null ? 0 : freshness.warningUntilMinutes + 1,
    Math.ceil(effectiveFreshnessMinutes),
  );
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
      refreshIntervalMinutes: freshness.refreshIntervalMinutes,
      providerDelayMinutes: freshness.providerDelayMinutes,
      refreshGraceMinutes,
      freshUntilMinutes,
      hideAfterMinutes,
    };
  }

  const timestamp = timestampInfo.timestamp;
  const ageMs = checkedAt - timestamp;
  const ageMinutes = Math.max(0, Math.floor(ageMs / 60_000));
  if (isImageTimestampRecent(new Date(timestamp), new Date(checkedAt), freshnessWithGrace)) {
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
      refreshIntervalMinutes: freshness.refreshIntervalMinutes,
      providerDelayMinutes: freshness.providerDelayMinutes,
      refreshGraceMinutes,
      freshUntilMinutes,
      hideAfterMinutes,
    };
  }

  if (
    freshness.warningUntilMinutes !== null &&
    ageMs >= 0 &&
    ageMs <= freshness.warningUntilMinutes * 60_000
  ) {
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
      refreshIntervalMinutes: freshness.refreshIntervalMinutes,
      providerDelayMinutes: freshness.providerDelayMinutes,
      refreshGraceMinutes,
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
    refreshIntervalMinutes: freshness.refreshIntervalMinutes,
    providerDelayMinutes: freshness.providerDelayMinutes,
    refreshGraceMinutes,
    freshUntilMinutes,
    hideAfterMinutes,
  };
};