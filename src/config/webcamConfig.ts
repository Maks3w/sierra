import {imageProviders} from './imagePipelineConfig';

export type {TimestampPreprocessPass, ImageTimestampProfile as CameraTimestampProfile} from './imagePipelineConfig';

export const webcamConfig = Object.fromEntries(
  Object.entries(imageProviders).map(([providerId, provider]) => [providerId, {
    freshness: provider.freshness,
    ocr: provider.ocr,
    requestTimeoutMs: provider.requestTimeoutMs,
  }]),
);
