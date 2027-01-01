import type {ImageTimestampInfo} from './timestampTypes';

export const extractLastModifiedTimestamp = (
  lastModifiedHeader?: string | null,
): ImageTimestampInfo | null => {
  const timestamp = lastModifiedHeader ? Date.parse(lastModifiedHeader) : Number.NaN;
  return Number.isFinite(timestamp)
    ? {
      timestamp,
      source: 'last-modified',
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: null,
    }
    : null;
};