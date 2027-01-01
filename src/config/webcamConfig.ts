import {
  imageOcrDefaults,
  imagePipelineDefaults,
  imageTimestampDefaults,
  imageTimestampProfiles,
} from './imagePipelineConfig';

export type {TimestampPreprocessPass} from './imagePipelineConfig';
export type CameraTimestampProfile = import('./imagePipelineConfig').ImageTimestampProfile;

export const webcamConfig = {
  freshness: {
    ...imageTimestampDefaults.freshness,
    timeZone: imageTimestampDefaults.timeZone,
  },
  timestamp: {
    ...imageOcrDefaults,
    fetchTimeoutMs: imagePipelineDefaults.requestTimeoutMs,
    ocrCharacters: imageOcrDefaults.characters,
    categories: imageTimestampProfiles,
  },
  availability: {
    requestTimeoutMs: 4000,
  },
} as const;
