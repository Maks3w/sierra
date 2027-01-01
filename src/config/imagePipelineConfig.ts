import {PSM} from 'tesseract.js';
import type {Place} from '@/types/Places';

export type ImageTimestampExtractor = 'ocr' | 'last-modified' | 'none';

export interface TimestampPreprocessPass {
  threshold?: number;
  normalize?: boolean;
  negate?: boolean;
}

export interface ImageTimestampProfile {
  crop: readonly [left: number, top: number, width: number, height: number];
  alternateCrops?: readonly (readonly [
    left: number,
    top: number,
    width: number,
    height: number,
  ])[];
  scale: number;
  targetHeight?: number;
  threshold?: number;
  alternateThresholds?: readonly number[];
  preprocessingPasses?: readonly TimestampPreprocessPass[];
  alternatePageSegmentations?: readonly (
    | typeof PSM.SINGLE_LINE
    | typeof PSM.SINGLE_WORD
    | typeof PSM.SINGLE_BLOCK
  )[];
  pageSegmentation:
    | typeof PSM.SINGLE_LINE
    | typeof PSM.SINGLE_WORD
    | typeof PSM.SINGLE_BLOCK;
  timeZone?: string;
  characterWhitelist?: string;
  timeOnlyFallback?: boolean;
}

export interface ImageTimestampFreshness {
  maxAgeMs: number;
  maxFutureSkewMs: number;
  veryOldThresholdMs: number;
  refreshIntervalMinutes: number;
  providerDelayMinutes: number;
  refreshGraceMinutes: number;
  warningUntilMinutes: number | null;
}

export const imageTimestampProfiles: Readonly<Record<string, ImageTimestampProfile>> = {
  dgt_bottom_right: {
    crop: [0.6, 0.78, 0.4, 0.15],
    alternateCrops: [
      [0.6, 0.82, 0.4, 0.1],
      [0.6, 0.86, 0.4, 0.12],
    ],
    scale: 5,
    preprocessingPasses: [
      {normalize: false, threshold: 210, negate: true},
      {normalize: true, threshold: 180, negate: true},
      {normalize: true, threshold: 140},
    ],
    pageSegmentation: PSM.SINGLE_BLOCK,
  },
  valdesqui_top_timestamp: {
    crop: [0, 0, 0.5, 0.06],
    scale: 4,
    targetHeight: 100,
    preprocessingPasses: [
      {normalize: false, threshold: 215, negate: true},
      {normalize: true, threshold: 150, negate: true},
    ],
    pageSegmentation: PSM.SINGLE_LINE,
    characterWhitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789/:- ',
  },
  meteocercedilla_top_left: {
    crop: [0, 0, 0.5, 0.08],
    scale: 4,
    targetHeight: 180,
    preprocessingPasses: [
      {normalize: true},
      {normalize: true, threshold: 180},
      {normalize: true, threshold: 200},
    ],
    alternatePageSegmentations: [PSM.SINGLE_BLOCK],
    pageSegmentation: PSM.SINGLE_LINE,
  },
  meteosierra_top_right: {
    crop: [0.7, 0, 0.3, 0.08],
    scale: 4,
    targetHeight: 120,
    preprocessingPasses: [
      {normalize: false, threshold: 215, negate: true},
      {normalize: false, threshold: 230, negate: true},
      {normalize: true, threshold: 150, negate: true},
    ],
    pageSegmentation: PSM.SINGLE_LINE,
    timeOnlyFallback: true,
  },
  meteocercedilla_weather_bottom: {
    crop: [0.28, 0.88, 0.43, 0.11],
    scale: 5,
    pageSegmentation: PSM.SINGLE_LINE,
  },
  meteosierra_weather_bottom: {
    crop: [0.28, 0.88, 0.65, 0.11],
    scale: 5,
    pageSegmentation: PSM.SINGLE_LINE,
    timeZone: 'UTC',
  },
};

export const imageTimestampDefaults = {
  timeZone: 'Europe/Madrid',
  freshness: {
    maxAgeMs: 60 * 60 * 1000,
    maxFutureSkewMs: 5 * 60 * 1000,
    veryOldThresholdMs: 365 * 24 * 60 * 60 * 1000,
    refreshIntervalMinutes: 5,
    providerDelayMinutes: 0,
    refreshGraceMinutes: 5,
    warningUntilMinutes: null,
  },
} as const;

export const imageOcrDefaults = {
  cacheTtlMs: 5 * 60 * 1000,
  languageDataVersion: '4.0.0_best_int',
  workerCount: 1,
  workerCacheMethod: 'none',
  defaultPageSegmentation: PSM.SINGLE_LINE,
  characters: '0123456789/:- ',
} as const;

export interface ImageProviderConfig {
  extractor: ImageTimestampExtractor;
  timestampProfile?: string;
  requestTimeoutMs?: number;
  maxImageBytes?: number;
  contentTypeFallback?: string | null;
  headers?: Record<string, string>;
  proxy?: boolean;
  timeZone?: string;
  freshness?: Partial<ImageTimestampFreshness>;
  unavailableImageHashes?: readonly string[];
}

export interface ImageResourceConfig {
  url: string;
  providerId: string;
  extractor?: ImageTimestampExtractor;
  timestampProfile?: string | null;
  requestTimeoutMs?: number;
  maxImageBytes?: number;
  contentTypeFallback?: string | null;
  headers?: Record<string, string>;
  proxy?: boolean;
  timeZone?: string;
}

export interface DynamicImageResourceConfig {
  id: string;
  origin: string;
  pathname: RegExp;
  providerId: string;
  headers?: Record<string, string>;
  proxy?: boolean;
}

export const imagePipelineDefaults = {
  requestTimeoutMs: 9000,
  maxImageBytes: 10 * 1024 * 1024,
  contentTypeFallback: null,
};

export const imageProviders = {
  dgt: {
    extractor: 'ocr',
    timestampProfile: 'dgt_bottom_right',
    contentTypeFallback: 'image/jpeg',
    freshness: {refreshIntervalMinutes: 5, providerDelayMinutes: 10},
    unavailableImageHashes: ['e8703ff5957fa4136be7c39ef1bc8c61d7d2c54a46537791a1fb08467145cdb3'],
  },
  valdesqui: {
    extractor: 'ocr',
    timestampProfile: 'valdesqui_top_timestamp',
    contentTypeFallback: 'image/jpeg',
    unavailableImageHashes: ['269cbb82a50db6f39e013f09dca3a9396499e57b18f3a9e9899d9882409a4f60'],
  },
  meteocercedilla: {
    extractor: 'ocr',
    timestampProfile: 'meteocercedilla_top_left',
    contentTypeFallback: 'image/jpeg',
    headers: {'Referer': 'https://meteocercedilla.com/'},
    proxy: true,
    freshness: {refreshIntervalMinutes: 5, refreshGraceMinutes: 60, warningUntilMinutes: 720},
  },
  meteosierra: {
    extractor: 'ocr',
    timestampProfile: 'meteosierra_top_right',
    contentTypeFallback: 'image/jpeg',
    headers: {'Referer': 'https://meteosierra.com/'},
    proxy: true,
    freshness: {refreshIntervalMinutes: 5, refreshGraceMinutes: 60},
  },
  puertonavacerrada: {
    extractor: 'last-modified',
    contentTypeFallback: 'image/jpeg',
    proxy: true,
  },
} as const satisfies Record<string, ImageProviderConfig>;

export const imageResources: Readonly<Record<string, ImageResourceConfig>> = {
  'dgt.161042': {
    url: 'https://etraffic.dgt.es/camarasEtraffic/161042.jpg',
    providerId: 'dgt',
  },
  'dgt.163996': {
    url: 'https://etraffic.dgt.es/camarasEtraffic/163996.jpg',
    providerId: 'dgt',
  },
  'dgt.161041': {
    url: 'https://etraffic.dgt.es/camarasEtraffic/161041.jpg',
    providerId: 'dgt',
  },
  'dgt.161040': {
    url: 'https://etraffic.dgt.es/camarasEtraffic/161040.jpg',
    providerId: 'dgt',
  },
  'dgt.168411': {
    url: 'https://etraffic.dgt.es/camarasEtraffic/168411.jpg',
    providerId: 'dgt',
  },
  'dgt.163994': {
    url: 'https://etraffic.dgt.es/camarasEtraffic/163994.jpg',
    providerId: 'dgt',
  },
  'valdesqui.parking': {
    url: 'https://valdesqui.es/~cam/parkingnew.jpg',
    providerId: 'valdesqui',
  },
  'valdesqui.pradera': {
    url: 'https://valdesqui.es/~cam/cota1800new.jpg',
    providerId: 'valdesqui',
  },
  'valdesqui.bola-del-mundo': {
    url: 'https://valdesqui.es/~cam/bolanew.jpg',
    providerId: 'valdesqui',
  },
  'valdesqui.estadio': {
    url: 'https://valdesqui.es/~cam/estadiumnew.jpg',
    providerId: 'valdesqui',
  },
  'meteocercedilla.webcam-oeste': {
    url: 'https://meteocercedilla.com/webcams/webcamoeste.jpg',
    providerId: 'meteocercedilla',
  },
  'meteocercedilla.webcam-sur': {
    url: 'https://meteocercedilla.com/webcams/webcamsur.jpg',
    providerId: 'meteocercedilla',
  },
  'meteocercedilla.webcam-norte': {
    url: 'https://meteocercedilla.com/webcams/webcamnorte.jpg',
    providerId: 'meteocercedilla',
  },
  'meteosierra.puerto-webcam': {
    url: 'https://meteosierra.com/cams/puerto-de-navacerrada/webcam.jpg',
    providerId: 'meteosierra',
    headers: {'Referer': 'https://meteosierra.com/webcams/puerto-de-navacerrada/'},
  },
  'meteosierra.telegrafo-webcam': {
    url: 'https://meteosierra.com/cams/telegrafo/webcam.jpg',
    providerId: 'meteosierra',
    headers: {'Referer': 'https://meteosierra.com/webcams/telegrafo/'},
  },
  'puertonavacerrada.telegrafo-webcam': {
    url: 'https://puertonavacerrada.com/webcam/WEBcamTeleg.jpg',
    providerId: 'puertonavacerrada',
  },
  'meteocercedilla.weather-temperature': {
    url: 'https://meteocercedilla.com/estacion/heatchillcomp.png',
    providerId: 'meteocercedilla',
    timestampProfile: 'meteocercedilla_weather_bottom',
  },
  'meteocercedilla.weather-wind': {
    url: 'https://meteocercedilla.com/estacion/wspeeddaycomp.png',
    providerId: 'meteocercedilla',
    timestampProfile: 'meteocercedilla_weather_bottom',
  },
  'meteocercedilla.weather-rain': {
    url: 'https://meteocercedilla.com/estacion/rainday.png',
    providerId: 'meteocercedilla',
    timestampProfile: 'meteocercedilla_weather_bottom',
  },
  'meteosierra.weather-hotel-corzo': {
    url: 'https://meteosierra.com/weewx/puerto/banner.png',
    providerId: 'meteosierra',
    timestampProfile: 'meteosierra_weather_bottom',
  },
};

export const dynamicImageResources = [
  {
    id: 'dgt-camera',
    origin: 'https://etraffic.dgt.es',
    pathname: /^\/camarasEtraffic\/\d+\.jpg$/,
    providerId: 'dgt',
  },
] as const satisfies readonly DynamicImageResourceConfig[];

const timestampProfileIds = new Set(Object.keys(imageTimestampProfiles));

const isInvalidContentTypeFallback = (contentType: string | null | undefined) => (
  contentType !== undefined && contentType !== null && !/^image\/[a-z0-9.+-]+$/i.test(contentType)
);

const isInvalidFreshness = (freshness: Partial<ImageTimestampFreshness> | undefined) => (
  freshness !== undefined && (
    (freshness.maxAgeMs !== undefined && (!Number.isFinite(freshness.maxAgeMs) || freshness.maxAgeMs <= 0)) ||
    (freshness.maxFutureSkewMs !== undefined && (
      !Number.isFinite(freshness.maxFutureSkewMs) || freshness.maxFutureSkewMs < 0
    )) ||
    (freshness.veryOldThresholdMs !== undefined && (
      !Number.isFinite(freshness.veryOldThresholdMs) || freshness.veryOldThresholdMs <= 0
    )) ||
    (freshness.refreshIntervalMinutes !== undefined && (
      !Number.isFinite(freshness.refreshIntervalMinutes) || freshness.refreshIntervalMinutes <= 0
    )) ||
    (freshness.providerDelayMinutes !== undefined && (
      !Number.isFinite(freshness.providerDelayMinutes) || freshness.providerDelayMinutes < 0
    )) ||
    (freshness.refreshGraceMinutes !== undefined && (
      !Number.isFinite(freshness.refreshGraceMinutes) || freshness.refreshGraceMinutes < 0
    )) ||
    (freshness.warningUntilMinutes !== undefined && freshness.warningUntilMinutes !== null && (
      !Number.isFinite(freshness.warningUntilMinutes) || freshness.warningUntilMinutes < 0
    ))
  )
);

const hasInvalidUnavailableImageHashes = (hashes: readonly string[] | undefined) => (
  hashes !== undefined && hashes.some((hash) => !/^[a-f\d]{64}$/i.test(hash))
);

export const validateImagePipelineConfig = (
  providers: Readonly<Record<string, ImageProviderConfig>>,
  resources: Readonly<Record<string, ImageResourceConfig>>,
  dynamicResources: readonly DynamicImageResourceConfig[],
): void => {
  const resourceUrls = new Set<string>();
  const dynamicIds = new Set<string>();
  const isInvalidTimeout = (timeoutMs: number | undefined) => (
    timeoutMs !== undefined && (!Number.isFinite(timeoutMs) || timeoutMs <= 0)
  );
  const isInvalidMaxImageBytes = (maxImageBytes: number | undefined) => (
    maxImageBytes !== undefined && (!Number.isSafeInteger(maxImageBytes) || maxImageBytes <= 0)
  );

  for (const [providerId, provider] of Object.entries(providers)) {
    if (!['ocr', 'last-modified', 'none'].includes(provider.extractor)) {
      throw new Error(`Unknown timestamp extractor for image provider: ${providerId}`);
    }
    if (provider.timestampProfile && !timestampProfileIds.has(provider.timestampProfile)) {
      throw new Error(`Unknown timestamp profile for image provider: ${providerId}`);
    }
    if (isInvalidTimeout(provider.requestTimeoutMs)) {
      throw new Error(`Invalid request timeout for image provider: ${providerId}`);
    }
    if (isInvalidMaxImageBytes(provider.maxImageBytes)) {
      throw new Error(`Invalid maximum image size for image provider: ${providerId}`);
    }
    if (isInvalidContentTypeFallback(provider.contentTypeFallback)) {
      throw new Error(`Invalid content type fallback for image provider: ${providerId}`);
    }
    if (isInvalidFreshness(provider.freshness)) {
      throw new Error(`Invalid timestamp freshness policy for image provider: ${providerId}`);
    }
    if (hasInvalidUnavailableImageHashes(provider.unavailableImageHashes)) {
      throw new Error(`Invalid unavailable image hash for image provider: ${providerId}`);
    }
  }

  for (const [resourceId, resource] of Object.entries(resources)) {
    if (!providers[resource.providerId]) {
      throw new Error(`Unknown image provider for image resource: ${resourceId}`);
    }
    const url = new URL(resource.url);
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      `${url.origin}${url.pathname}` !== resource.url
    ) {
      throw new Error(`Invalid canonical image URL for image resource: ${resourceId}`);
    }
    const canonicalUrl = `${url.origin}${url.pathname}`;
    if (resourceUrls.has(canonicalUrl)) {
      throw new Error(`Duplicate canonical image URL for image resource: ${resourceId}`);
    }
    resourceUrls.add(canonicalUrl);

    if (
      resource.timestampProfile !== undefined &&
      resource.timestampProfile !== null &&
      !timestampProfileIds.has(resource.timestampProfile)
    ) {
      throw new Error(`Unknown timestamp profile for image resource: ${resourceId}`);
    }
    if (resource.extractor && !['ocr', 'last-modified', 'none'].includes(resource.extractor)) {
      throw new Error(`Unknown timestamp extractor for image resource: ${resourceId}`);
    }
    if (isInvalidTimeout(resource.requestTimeoutMs)) {
      throw new Error(`Invalid request timeout for image resource: ${resourceId}`);
    }
    if (isInvalidMaxImageBytes(resource.maxImageBytes)) {
      throw new Error(`Invalid maximum image size for image resource: ${resourceId}`);
    }
    if (isInvalidContentTypeFallback(resource.contentTypeFallback)) {
      throw new Error(`Invalid content type fallback for image resource: ${resourceId}`);
    }
  }

  for (const resource of dynamicResources) {
    if (dynamicIds.has(resource.id) || Object.hasOwn(resources, resource.id)) {
      throw new Error(`Duplicate dynamic image resource ID: ${resource.id}`);
    }
    dynamicIds.add(resource.id);
    if (!providers[resource.providerId]) {
      throw new Error(`Unknown image provider for dynamic resource: ${resource.id}`);
    }
    const origin = new URL(resource.origin);
    if (
      origin.protocol !== 'https:' ||
      origin.username ||
      origin.password ||
      origin.pathname !== '/' ||
      origin.search ||
      origin.hash ||
      origin.origin !== resource.origin ||
      resource.pathname.global ||
      resource.pathname.sticky ||
      !resource.pathname.source.startsWith('^') ||
      !resource.pathname.source.endsWith('$')
    ) {
      throw new Error(`Invalid origin for dynamic image resource: ${resource.id}`);
    }
  }
};

export const validateImageResourceReferences = (
  placesToValidate: readonly Place[],
  resources: Readonly<Record<string, ImageResourceConfig>>,
  dynamicResources: readonly DynamicImageResourceConfig[],
): void => {
  const validateReference = (
    resourceId: string | undefined,
    description: string,
  ) => {
    if (!resourceId) {
      throw new Error(`Missing image resource ID for ${description}`);
    }

    const staticResource = resources[resourceId];
    const dynamicMatches = dynamicResources.filter(({id}) => id === resourceId);
    const matchCount = Number(staticResource !== undefined) + dynamicMatches.length;
    if (matchCount !== 1) {
      throw new Error(`Image resource ID must resolve exactly once: ${resourceId}`);
    }

  };

  for (const place of placesToValidate) {
    for (const webcam of place.webcams) {
      validateReference(webcam.imageResourceId, `webcam ${webcam.name}`);
    }
    for (const weather of place.weather) {
      if (weather.imageResourceId || /^https?:\/\//i.test(weather.value)) {
        validateReference(weather.imageResourceId, `weather image ${weather.type}`);
      }
    }
  }
};

validateImagePipelineConfig(imageProviders, imageResources, dynamicImageResources);

export const getImageResourceConfig = (resourceId: string | undefined) => {
  const resource = resourceId ? imageResources[resourceId] : undefined;
  if (!resource) return undefined;

  const provider = (imageProviders as Readonly<Record<string, ImageProviderConfig>>)[resource.providerId];
  if (!provider) return undefined;

  return {
    ...resource,
    headers: resource.headers ?? provider.headers,
    proxy: resource.proxy ?? provider.proxy ?? false,
  };
};

export const getImageResourceUrl = (resourceId: string): string => {
  const resource = getImageResourceConfig(resourceId);
  if (!resource) throw new Error(`Unknown image resource ID: ${resourceId}`);
  return resource.url;
};

export interface ResolvedImagePipelineConfig {
  resourceId: string;
  providerId: string;
  extractor: ImageTimestampExtractor;
  timestampProfile: string | null;
  requestTimeoutMs: number;
  maxImageBytes: number;
  contentTypeFallback: string | null;
  headers?: Record<string, string>;
  proxy: boolean;
  timeZone: string;
  freshness: ImageTimestampFreshness;
  unavailableImageHashes: readonly string[];
}

export const resolveImagePipelineConfig = (
  url: URL,
  providers: Readonly<Record<string, ImageProviderConfig>> = imageProviders,
  resources: Readonly<Record<string, ImageResourceConfig>> = imageResources,
  dynamicResources: readonly DynamicImageResourceConfig[] = dynamicImageResources,
): ResolvedImagePipelineConfig | null => {
  const resourceEntry = Object.entries(resources).find(([, candidate]) => {
    const resourceUrl = new URL(candidate.url);
    return resourceUrl.origin === url.origin && resourceUrl.pathname === url.pathname;
  });
  const resourceId = resourceEntry?.[0];
  const resource = resourceEntry?.[1];
  const dynamicResource = resource ? undefined : dynamicResources.find(({origin, pathname}) => (
    origin === url.origin && pathname.test(url.pathname)
  ));
  const providerId = resource?.providerId ?? dynamicResource?.providerId;
  if (!providerId) return null;

  const provider = providers[providerId];
  if (!provider) return null;
  const extractor = resource?.extractor ?? provider.extractor;
  const timestampProfile = resource?.timestampProfile === null
    ? null
    : resource?.timestampProfile ?? provider.timestampProfile ?? null;
  const profile = timestampProfile
    ? imageTimestampProfiles[timestampProfile as keyof typeof imageTimestampProfiles]
    : undefined;
  const contentTypeFallback = resource?.contentTypeFallback !== undefined
    ? resource.contentTypeFallback
    : provider.contentTypeFallback ?? imagePipelineDefaults.contentTypeFallback;
  return {
    resourceId: resourceId ?? dynamicResource!.id,
    providerId,
    extractor,
    timestampProfile,
    requestTimeoutMs: resource?.requestTimeoutMs
      ?? provider.requestTimeoutMs
      ?? imagePipelineDefaults.requestTimeoutMs,
    maxImageBytes: resource?.maxImageBytes
      ?? provider.maxImageBytes
      ?? imagePipelineDefaults.maxImageBytes,
    contentTypeFallback,
    headers: resource?.headers ?? dynamicResource?.headers ?? provider.headers,
    proxy: resource?.proxy ?? dynamicResource?.proxy ?? provider.proxy ?? false,
    timeZone: resource?.timeZone ?? provider.timeZone ?? profile?.timeZone ?? imageTimestampDefaults.timeZone,
    freshness: {
      maxAgeMs: provider.freshness?.maxAgeMs
        ?? imageTimestampDefaults.freshness.maxAgeMs,
      maxFutureSkewMs: provider.freshness?.maxFutureSkewMs
        ?? imageTimestampDefaults.freshness.maxFutureSkewMs,
      veryOldThresholdMs: provider.freshness?.veryOldThresholdMs
        ?? imageTimestampDefaults.freshness.veryOldThresholdMs,
      refreshIntervalMinutes: provider.freshness?.refreshIntervalMinutes
        ?? imageTimestampDefaults.freshness.refreshIntervalMinutes,
      providerDelayMinutes: provider.freshness?.providerDelayMinutes
        ?? imageTimestampDefaults.freshness.providerDelayMinutes,
      refreshGraceMinutes: provider.freshness?.refreshGraceMinutes
        ?? imageTimestampDefaults.freshness.refreshGraceMinutes,
      warningUntilMinutes: provider.freshness?.warningUntilMinutes
        ?? imageTimestampDefaults.freshness.warningUntilMinutes,
    },
    unavailableImageHashes: provider.unavailableImageHashes ?? [],
  };
};