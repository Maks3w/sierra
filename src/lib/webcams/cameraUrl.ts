import places from '@/config/placesConfig';
import {
  dynamicImageResources,
  getImageResourceConfig,
  imageResources,
  resolveImagePipelineConfig,
} from '@/config/imagePipelineConfig';

const configuredWebcams = places.flatMap(({webcams}) => webcams);
const configuredProxyImages = Object.entries(imageResources).flatMap(([resourceId, resource]) => {
  const resolvedResource = getImageResourceConfig(resourceId);
  return resolvedResource?.proxy
    ? [{...resource, headers: resolvedResource.headers}]
    : [];
});

export interface ResolvedCameraRequest {
  url: string;
  headers?: Record<string, string>;
}

export const getDynamicCameraUrlPattern = (url: URL) => (
  dynamicImageResources.find(({origin, pathname}) => (
    url.origin === origin && pathname.test(url.pathname)
  ))
);

export const resolveCameraRequest = (
  value: string,
): ResolvedCameraRequest | null => {
  const webcam = configuredWebcams.find(({url}) => url === value);
  if (webcam) {
    return {
      url: webcam.url,
      headers: resolveImagePipelineConfig(new URL(webcam.url))?.headers,
    };
  }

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

export const resolveProxyImageRequest = (
  value: string,
): ResolvedCameraRequest | null => {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.hash) return null;

    const resource = configuredProxyImages.find((candidate) => {
      const configuredUrl = new URL(candidate.url);
      return configuredUrl.origin === url.origin && configuredUrl.pathname === url.pathname;
    });
    if (!resource) return null;

    const targetUrl = new URL(resource.url);
    const query = url.search.slice(1);
    if (/^(?:\d+|t=\d+)$/.test(query)) targetUrl.search = `?${query}`;
    return {url: targetUrl.toString(), headers: resource.headers};
  } catch {
    return null;
  }
};
