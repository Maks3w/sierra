import {
  getCameraTimestamp,
  isCameraTimestampRecent,
  supportsCameraTimestamp,
} from './cameraTimestamp';
import {webcamConfig} from '@/config/webcamConfig';
import type {Webcam} from '@/types/Places';

type WebcamSource = string | Pick<Webcam, 'url' | 'headers'>;

export const isWebcamAvailable = async (source: WebcamSource): Promise<boolean> => {
  const url = typeof source === 'string' ? source : source.url;
  const headers = typeof source === 'string' ? undefined : source.headers;
  const parsedUrl = new URL(url);
  const hasTimestamp = supportsCameraTimestamp(parsedUrl);

  const placeholderSize = webcamConfig.availability.placeholderSizes[parsedUrl.hostname];
  const checksLastModified = webcamConfig.availability.lastModifiedHosts.includes(parsedUrl.hostname);
  if (placeholderSize !== undefined || checksLastModified) {
    try {
      const response = await fetch(`${url}?${Date.now()}`, {
        method: 'HEAD',
        cache: 'no-store',
        signal: AbortSignal.timeout(webcamConfig.availability.requestTimeoutMs),
      });

      if (placeholderSize !== undefined &&
        response.headers.get('content-length') === String(placeholderSize)) {
        return false;
      }

      if (checksLastModified) {
        if (!response.ok) return false;

        const lastModified = response.headers.get('last-modified');
        return lastModified
          ? isCameraTimestampRecent(new Date(lastModified))
          : true;
      }
    } catch {
      if (!hasTimestamp) {
        return true;
      }
    }
  }

  if (!hasTimestamp) return true;

  const timestamp = await getCameraTimestamp(url, headers);
  return timestamp !== null && isCameraTimestampRecent(new Date(timestamp));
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
