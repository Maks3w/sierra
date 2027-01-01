import places from '@/config/placesConfig';
import {webcamConfig} from '@/config/webcamConfig';

const configuredWebcams = places.flatMap(({webcams}) => webcams);

export interface ResolvedCameraRequest {
  url: string;
  headers?: Record<string, string>;
}

export const getDynamicCameraUrlPattern = (url: URL) => (
  webcamConfig.dynamicCameraUrlPatterns.find(({origin, pathname}) => (
    url.origin === origin && pathname.test(url.pathname)
  ))
);

export const resolveCameraRequest = (
  value: string,
): ResolvedCameraRequest | null => {
  const webcam = configuredWebcams.find(({url}) => url === value);
  if (webcam) return {url: webcam.url, headers: webcam.headers};

  try {
    const url = new URL(value);
    const authority = url.href.slice(url.protocol.length + 2).split(/[/?#]/, 1)[0];
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      authority.includes('@') ||
      url.search ||
      url.hash ||
      value.includes('?') ||
      value.includes('#')
    ) {
      return null;
    }

    const pattern = getDynamicCameraUrlPattern(url);
    return pattern
      ? {url: new URL(url.pathname, pattern.origin).toString()}
      : null;
  } catch {
    return null;
  }
};
