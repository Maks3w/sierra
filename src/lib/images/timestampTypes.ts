export type ImageTimestampSource = 'ocr' | 'ocr-time-only' | 'last-modified';
export type ImageTimestampClassification = 'assessed' | 'uncertain';
export type ImageTimestampUncertaintyReason =
  | 'conflicting-readings'
  | 'single-component'
  | 'very-old'
  | 'time-only';

export interface ImageTimestampInfo {
  timestamp: number | null;
  source: ImageTimestampSource | null;
  lastModified?: string | null;
  classification: ImageTimestampClassification;
  uncertaintyReason: ImageTimestampUncertaintyReason | null;
  ocrReading: string | null;
  ocrTime?: string;
  outOfService?: boolean;
}

export type CameraTimestampSource = ImageTimestampSource;
export type CameraTimestampClassification = ImageTimestampClassification;
export type CameraTimestampUncertaintyReason = ImageTimestampUncertaintyReason;
export type CameraTimestampInfo = ImageTimestampInfo;

export interface TimestampCandidate {
  timestamp: number;
  reading: string;
}

export interface TimeOnlyCandidate {
  time: string;
  reading: string;
}

export interface TimestampRecognition {
  completeCandidates: TimestampCandidate[];
  timeOnlyCandidates: TimeOnlyCandidate[];
  outOfService?: boolean;
}