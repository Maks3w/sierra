import {
  getCameraTimestampInfo,
  supportsCameraTimestamp,
} from './cameraTimestamp';
import type {Webcam} from '@/types/Places';

type WebcamSource = string | Pick<Webcam, 'url' | 'headers' | 'unavailableReason'>;

export const isWebcamAvailable = async (source: WebcamSource): Promise<boolean> => {
  if (typeof source !== 'string' && source.unavailableReason) return false;

  const url = typeof source === 'string' ? source : source.url;
  const headers = typeof source === 'string' ? undefined : source.headers;
  const parsedUrl = new URL(url);
  if (!supportsCameraTimestamp(parsedUrl)) return true;

  const timestampInfo = await getCameraTimestampInfo(url, headers);
  return !timestampInfo?.outOfService;
};

export const splitByAvailability = async <T>(
  items: T[],
  getSource: (item: T) => WebcamSource,
): Promise<{available: T[]; unavailable: T[]}> => {
  const availability = await Promise.all(items.map((item) => isWebcamAvailable(getSource(item))));
  return {
    available: items.filter((_, index) => availability[index]),
    unavailable: items.filter((_, index) => !availability[index]),
  };
};
