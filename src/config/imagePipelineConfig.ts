import {PSM} from 'tesseract.js';
import {PublicTransportDirection, PublicTransportType} from '@/types/Places';
import type {Place, PlaceDefinition} from '@/types/Places';

export type ImageTimestampExtractor = 'ocr' | 'last-modified' | 'none';

export interface TimestampPreprocessPass {
  threshold: number | null;
  normalize: boolean;
  negate: boolean;
}

export interface ImageTimestampProfile {
  crop: readonly [left: number, top: number, width: number, height: number];
  alternateCrops: readonly (readonly [
    left: number,
    top: number,
    width: number,
    height: number,
  ])[];
  scale: number;
  targetHeight: number | null;
  preprocessingPasses: readonly TimestampPreprocessPass[];
  alternatePageSegmentations: readonly (
    | typeof PSM.SINGLE_LINE
    | typeof PSM.SINGLE_WORD
    | typeof PSM.SINGLE_BLOCK
  )[];
  pageSegmentation:
    | typeof PSM.SINGLE_LINE
    | typeof PSM.SINGLE_WORD
    | typeof PSM.SINGLE_BLOCK;
  timeZone: string;
  characterWhitelist: string;
  timeOnlyFallback: boolean;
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

export interface ImageProviderConfig {
  extractor: ImageTimestampExtractor;
  ocr: ImageOcrConfig | null;
  requestTimeoutMs: number;
  maxImageBytes: number;
  contentTypeFallback: string | null;
  headers: Record<string, string>;
  proxy: boolean;
  parallelDirect?: boolean;
  freshness: ImageTimestampFreshness;
  unavailableImageHashes: readonly string[];
}

export interface ImageOcrConfig {
  cacheTtlMs: number;
  languageDataVersion: string;
  workerCount: number;
  workerCacheMethod: string;
  profiles: Readonly<Record<string, ImageTimestampProfile>>;
}

export interface ResolvedImageOcrConfig extends Omit<ImageOcrConfig, 'profiles'> {
  profileId: string;
  profile: ImageTimestampProfile;
}

export interface ImageResourceConfig {
  url: string;
  providerId: string;
  ocrProfileId: string | null;
  headers?: Record<string, string>;
}

export interface DynamicImageResourceConfig {
  id: string;
  origin: string;
  pathname: RegExp;
  providerId: string;
  ocrProfileId: string | null;
}

export const imageProviders = {
  dgt: {
    extractor: 'ocr',
    ocr: {
      cacheTtlMs: 5 * 60 * 1000,
      languageDataVersion: '4.0.0_best_int',
      workerCount: 1,
      workerCacheMethod: 'none',
      profiles: {
        camera: {
          crop: [0.6, 0.78, 0.4, 0.15],
          alternateCrops: [
            [0.6, 0.82, 0.4, 0.1],
            [0.6, 0.86, 0.4, 0.12],
          ],
          scale: 5,
          targetHeight: null,
          preprocessingPasses: [
            {normalize: false, threshold: 210, negate: true},
            {normalize: true, threshold: 180, negate: true},
            {normalize: true, threshold: 140, negate: false},
          ],
          alternatePageSegmentations: [],
          pageSegmentation: PSM.SINGLE_BLOCK,
          timeZone: 'Europe/Madrid',
          characterWhitelist: '0123456789/:- ',
          timeOnlyFallback: false,
        },
      },
    },
    requestTimeoutMs: 9000,
    maxImageBytes: 10 * 1024 * 1024,
    contentTypeFallback: 'image/jpeg',
    headers: {},
    proxy: false,
    parallelDirect: true,
    freshness: {
      maxAgeMs: 60 * 60 * 1000,
      maxFutureSkewMs: 5 * 60 * 1000,
      veryOldThresholdMs: 365 * 24 * 60 * 60 * 1000,
      refreshIntervalMinutes: 5,
      providerDelayMinutes: 10,
      refreshGraceMinutes: 5,
      warningUntilMinutes: null,
    },
    unavailableImageHashes: ['e8703ff5957fa4136be7c39ef1bc8c61d7d2c54a46537791a1fb08467145cdb3'],
  },
  valdesqui: {
    extractor: 'ocr',
    ocr: {
      cacheTtlMs: 5 * 60 * 1000,
      languageDataVersion: '4.0.0_best_int',
      workerCount: 1,
      workerCacheMethod: 'none',
      profiles: {
        camera: {
          crop: [0, 0, 0.5, 0.06],
          alternateCrops: [],
          scale: 4,
          targetHeight: 100,
          preprocessingPasses: [
            {normalize: false, threshold: 215, negate: true},
            {normalize: true, threshold: 150, negate: true},
          ],
          alternatePageSegmentations: [],
          pageSegmentation: PSM.SINGLE_LINE,
          timeZone: 'Europe/Madrid',
          characterWhitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789/:- ',
          timeOnlyFallback: false,
        },
      },
    },
    requestTimeoutMs: 9000,
    maxImageBytes: 10 * 1024 * 1024,
    contentTypeFallback: 'image/jpeg',
    headers: {},
    proxy: false,
    parallelDirect: true,
    freshness: {
      maxAgeMs: 60 * 60 * 1000,
      maxFutureSkewMs: 5 * 60 * 1000,
      veryOldThresholdMs: 365 * 24 * 60 * 60 * 1000,
      refreshIntervalMinutes: 5,
      providerDelayMinutes: 0,
      refreshGraceMinutes: 5,
      warningUntilMinutes: null,
    },
    unavailableImageHashes: ['269cbb82a50db6f39e013f09dca3a9396499e57b18f3a9e9899d9882409a4f60'],
  },
  meteocercedilla: {
    extractor: 'ocr',
    ocr: {
      cacheTtlMs: 5 * 60 * 1000,
      languageDataVersion: '4.0.0_best_int',
      workerCount: 1,
      workerCacheMethod: 'none',
      profiles: {
        camera: {
          crop: [0, 0, 0.5, 0.08],
          alternateCrops: [],
          scale: 4,
          targetHeight: 180,
          preprocessingPasses: [
            {normalize: true, threshold: null, negate: false},
            {normalize: true, threshold: 180, negate: false},
            {normalize: true, threshold: 200, negate: false},
          ],
          alternatePageSegmentations: [PSM.SINGLE_BLOCK],
          pageSegmentation: PSM.SINGLE_LINE,
          timeZone: 'Europe/Madrid',
          characterWhitelist: '0123456789/:- ',
          timeOnlyFallback: false,
        },
        weather: {
          crop: [0.28, 0.88, 0.43, 0.11],
          alternateCrops: [],
          scale: 5,
          targetHeight: null,
          preprocessingPasses: [{normalize: true, threshold: null, negate: false}],
          alternatePageSegmentations: [],
          pageSegmentation: PSM.SINGLE_LINE,
          timeZone: 'Europe/Madrid',
          characterWhitelist: '0123456789/:- ',
          timeOnlyFallback: false,
        },
      },
    },
    requestTimeoutMs: 9000,
    maxImageBytes: 10 * 1024 * 1024,
    contentTypeFallback: 'image/jpeg',
    headers: {Referer: 'https://meteocercedilla.com/'},
    proxy: true,
    freshness: {
      maxAgeMs: 60 * 60 * 1000,
      maxFutureSkewMs: 5 * 60 * 1000,
      veryOldThresholdMs: 365 * 24 * 60 * 60 * 1000,
      refreshIntervalMinutes: 5,
      providerDelayMinutes: 0,
      refreshGraceMinutes: 60,
      warningUntilMinutes: 720,
    },
    unavailableImageHashes: [],
  },
  meteosierra: {
    extractor: 'ocr',
    ocr: {
      cacheTtlMs: 5 * 60 * 1000,
      languageDataVersion: '4.0.0_best_int',
      workerCount: 1,
      workerCacheMethod: 'none',
      profiles: {
        camera: {
          crop: [0.7, 0, 0.3, 0.08],
          alternateCrops: [],
          scale: 4,
          targetHeight: 120,
          preprocessingPasses: [
            {normalize: false, threshold: 215, negate: true},
            {normalize: false, threshold: 230, negate: true},
            {normalize: true, threshold: 150, negate: true},
          ],
          alternatePageSegmentations: [],
          pageSegmentation: PSM.SINGLE_LINE,
          timeZone: 'Europe/Madrid',
          characterWhitelist: '0123456789/:- ',
          timeOnlyFallback: true,
        },
        weather: {
          crop: [0.28, 0.88, 0.65, 0.11],
          alternateCrops: [],
          scale: 5,
          targetHeight: null,
          preprocessingPasses: [{normalize: true, threshold: null, negate: false}],
          alternatePageSegmentations: [],
          pageSegmentation: PSM.SINGLE_LINE,
          timeZone: 'UTC',
          characterWhitelist: '0123456789/:- ',
          timeOnlyFallback: false,
        },
      },
    },
    requestTimeoutMs: 9000,
    maxImageBytes: 10 * 1024 * 1024,
    contentTypeFallback: 'image/jpeg',
    headers: {Referer: 'https://meteosierra.com/'},
    proxy: true,
    freshness: {
      maxAgeMs: 60 * 60 * 1000,
      maxFutureSkewMs: 5 * 60 * 1000,
      veryOldThresholdMs: 365 * 24 * 60 * 60 * 1000,
      refreshIntervalMinutes: 5,
      providerDelayMinutes: 0,
      refreshGraceMinutes: 60,
      warningUntilMinutes: null,
    },
    unavailableImageHashes: [],
  },
  puertonavacerrada: {
    extractor: 'last-modified',
    ocr: null,
    requestTimeoutMs: 9000,
    maxImageBytes: 10 * 1024 * 1024,
    contentTypeFallback: 'image/jpeg',
    headers: {},
    proxy: true,
    freshness: {
      maxAgeMs: 60 * 60 * 1000,
      maxFutureSkewMs: 5 * 60 * 1000,
      veryOldThresholdMs: 365 * 24 * 60 * 60 * 1000,
      refreshIntervalMinutes: 5,
      providerDelayMinutes: 0,
      refreshGraceMinutes: 5,
      warningUntilMinutes: null,
    },
    unavailableImageHashes: [],
  },
} as const satisfies Record<string, ImageProviderConfig>;

export const imageResources: Readonly<Record<string, ImageResourceConfig>> = {
  'dgt.161042': {
    url: 'https://etraffic.dgt.es/camarasEtraffic/161042.jpg',
    providerId: 'dgt',
    ocrProfileId: 'camera',
  },
  'dgt.163996': {
    url: 'https://etraffic.dgt.es/camarasEtraffic/163996.jpg',
    providerId: 'dgt',
    ocrProfileId: 'camera',
  },
  'dgt.161041': {
    url: 'https://etraffic.dgt.es/camarasEtraffic/161041.jpg',
    providerId: 'dgt',
    ocrProfileId: 'camera',
  },
  'dgt.161040': {
    url: 'https://etraffic.dgt.es/camarasEtraffic/161040.jpg',
    providerId: 'dgt',
    ocrProfileId: 'camera',
  },
  'dgt.168411': {
    url: 'https://etraffic.dgt.es/camarasEtraffic/168411.jpg',
    providerId: 'dgt',
    ocrProfileId: 'camera',
  },
  'dgt.163994': {
    url: 'https://etraffic.dgt.es/camarasEtraffic/163994.jpg',
    providerId: 'dgt',
    ocrProfileId: 'camera',
  },
  'valdesqui.parking': {
    url: 'https://valdesqui.es/~cam/parkingnew.jpg',
    providerId: 'valdesqui',
    ocrProfileId: 'camera',
  },
  'valdesqui.pradera': {
    url: 'https://valdesqui.es/~cam/cota1800new.jpg',
    providerId: 'valdesqui',
    ocrProfileId: 'camera',
  },
  'valdesqui.bola-del-mundo': {
    url: 'https://valdesqui.es/~cam/bolanew.jpg',
    providerId: 'valdesqui',
    ocrProfileId: 'camera',
  },
  'valdesqui.estadio': {
    url: 'https://valdesqui.es/~cam/estadiumnew.jpg',
    providerId: 'valdesqui',
    ocrProfileId: 'camera',
  },
  'meteocercedilla.webcam-oeste': {
    url: 'https://meteocercedilla.com/webcams/webcamoeste.jpg',
    providerId: 'meteocercedilla',
    ocrProfileId: 'camera',
  },
  'meteocercedilla.webcam-sur': {
    url: 'https://meteocercedilla.com/webcams/webcamsur.jpg',
    providerId: 'meteocercedilla',
    ocrProfileId: 'camera',
  },
  'meteocercedilla.webcam-norte': {
    url: 'https://meteocercedilla.com/webcams/webcamnorte.jpg',
    providerId: 'meteocercedilla',
    ocrProfileId: 'camera',
  },
  'meteosierra.puerto-webcam': {
    url: 'https://meteosierra.com/cams/puerto-de-navacerrada/webcam.jpg',
    providerId: 'meteosierra',
    ocrProfileId: 'camera',
    headers: {'Referer': 'https://meteosierra.com/webcams/puerto-de-navacerrada/'},
  },
  'meteosierra.telegrafo-webcam': {
    url: 'https://meteosierra.com/cams/telegrafo/webcam.jpg',
    providerId: 'meteosierra',
    ocrProfileId: 'camera',
    headers: {'Referer': 'https://meteosierra.com/webcams/telegrafo/'},
  },
  'puertonavacerrada.telegrafo-webcam': {
    url: 'https://puertonavacerrada.com/webcam/WEBcamTeleg.jpg',
    providerId: 'puertonavacerrada',
    ocrProfileId: null,
  },
  'meteocercedilla.weather-temperature': {
    url: 'https://meteocercedilla.com/estacion/heatchillcomp.png',
    providerId: 'meteocercedilla',
    ocrProfileId: 'weather',
  },
  'meteocercedilla.weather-wind': {
    url: 'https://meteocercedilla.com/estacion/wspeeddaycomp.png',
    providerId: 'meteocercedilla',
    ocrProfileId: 'weather',
  },
  'meteocercedilla.weather-rain': {
    url: 'https://meteocercedilla.com/estacion/rainday.png',
    providerId: 'meteocercedilla',
    ocrProfileId: 'weather',
  },
  'meteosierra.weather-hotel-corzo': {
    url: 'https://meteosierra.com/weewx/puerto/banner.png',
    providerId: 'meteosierra',
    ocrProfileId: 'weather',
  },
};

export const dynamicImageResources = [
  {
    id: 'dgt-camera',
    origin: 'https://etraffic.dgt.es',
    pathname: /^\/camarasEtraffic\/\d+\.jpg$/,
    providerId: 'dgt',
    ocrProfileId: 'camera',
  },
] as const satisfies readonly DynamicImageResourceConfig[];

const isInvalidContentTypeFallback = (contentType: string | null) => (
  contentType !== null && !/^image\/[a-z0-9.+-]+$/i.test(contentType)
);

const isInvalidFreshness = (freshness: ImageTimestampFreshness | undefined) => (
  !freshness ||
  !Number.isFinite(freshness.maxAgeMs) || freshness.maxAgeMs <= 0 ||
  !Number.isFinite(freshness.maxFutureSkewMs) || freshness.maxFutureSkewMs < 0 ||
  !Number.isFinite(freshness.veryOldThresholdMs) || freshness.veryOldThresholdMs <= 0 ||
  !Number.isFinite(freshness.refreshIntervalMinutes) || freshness.refreshIntervalMinutes <= 0 ||
  !Number.isFinite(freshness.providerDelayMinutes) || freshness.providerDelayMinutes < 0 ||
  !Number.isFinite(freshness.refreshGraceMinutes) || freshness.refreshGraceMinutes < 0 ||
  (freshness.warningUntilMinutes !== null && (
    !Number.isFinite(freshness.warningUntilMinutes) || freshness.warningUntilMinutes < 0
  ))
);

const isInvalidTimestampProfile = (profile: ImageTimestampProfile | undefined) => {
  if (
    !profile ||
    !Array.isArray(profile.crop) ||
    !Array.isArray(profile.alternateCrops) ||
    !Array.isArray(profile.preprocessingPasses) ||
    !Array.isArray(profile.alternatePageSegmentations) ||
    typeof profile.timeZone !== 'string' ||
    !profile.timeZone
  ) {
    return true;
  }
  const allCrops = [profile.crop, ...profile.alternateCrops];
  let invalidTimeZone = false;
  try {
    new Intl.DateTimeFormat('en-GB', {timeZone: profile.timeZone});
  } catch {
    invalidTimeZone = true;
  }
  return (
    allCrops.some((crop) => (
      !Array.isArray(crop) ||
      crop.length !== 4 ||
      crop.some((value: number) => !Number.isFinite(value) || value < 0 || value > 1) ||
      crop[2] <= 0 ||
      crop[3] <= 0
    )) ||
    !Number.isFinite(profile.scale) || profile.scale <= 0 ||
    (profile.targetHeight !== null && (!Number.isFinite(profile.targetHeight) || profile.targetHeight <= 0)) ||
    profile.preprocessingPasses.length === 0 ||
    profile.preprocessingPasses.some((pass) => (
      !pass ||
      (pass.threshold !== null && (
        !Number.isFinite(pass.threshold) || pass.threshold < 0 || pass.threshold > 255
      )) ||
      typeof pass.normalize !== 'boolean' || typeof pass.negate !== 'boolean'
    )) ||
    ![PSM.SINGLE_LINE, PSM.SINGLE_WORD, PSM.SINGLE_BLOCK].includes(profile.pageSegmentation) ||
    profile.alternatePageSegmentations.some((segmentation) => (
      ![PSM.SINGLE_LINE, PSM.SINGLE_WORD, PSM.SINGLE_BLOCK].includes(segmentation)
    )) ||
    invalidTimeZone ||
    typeof profile.characterWhitelist !== 'string' || !profile.characterWhitelist ||
    typeof profile.timeOnlyFallback !== 'boolean'
  );
};

const hasInvalidUnavailableImageHashes = (hashes: readonly string[] | undefined) => (
  !Array.isArray(hashes) || hashes.some((hash) => !/^[a-f\d]{64}$/i.test(hash))
);

export const validateImagePipelineConfig = (
  providers: Readonly<Record<string, ImageProviderConfig>>,
  resources: Readonly<Record<string, ImageResourceConfig>>,
  dynamicResources: readonly DynamicImageResourceConfig[],
): void => {
  const resourceUrls = new Set<string>();
  const dynamicIds = new Set<string>();
  const isInvalidTimeout = (timeoutMs: number) => !Number.isFinite(timeoutMs) || timeoutMs <= 0;
  const isInvalidMaxImageBytes = (maxImageBytes: number) => (
    !Number.isSafeInteger(maxImageBytes) || maxImageBytes <= 0
  );

  for (const [providerId, provider] of Object.entries(providers)) {
    if (!['ocr', 'last-modified', 'none'].includes(provider.extractor)) {
      throw new Error(`Unknown timestamp extractor for image provider: ${providerId}`);
    }
    if (isInvalidTimeout(provider.requestTimeoutMs)) {
      throw new Error(`Invalid request timeout for image provider: ${providerId}`);
    }
    if (isInvalidMaxImageBytes(provider.maxImageBytes)) {
      throw new Error(`Invalid maximum image size for image provider: ${providerId}`);
    }
    if (provider.contentTypeFallback === undefined || isInvalidContentTypeFallback(provider.contentTypeFallback)) {
      throw new Error(`Invalid content type fallback for image provider: ${providerId}`);
    }
    if (isInvalidFreshness(provider.freshness)) {
      throw new Error(`Invalid timestamp freshness policy for image provider: ${providerId}`);
    }
    if (hasInvalidUnavailableImageHashes(provider.unavailableImageHashes)) {
      throw new Error(`Invalid unavailable image hash for image provider: ${providerId}`);
    }
    if (
      !provider.headers ||
      typeof provider.headers !== 'object' ||
      Array.isArray(provider.headers) ||
      Object.values(provider.headers).some((value) => typeof value !== 'string')
    ) {
      throw new Error(`Invalid request headers for image provider: ${providerId}`);
    }
    if (typeof provider.proxy !== 'boolean') {
      throw new Error(`Invalid proxy setting for image provider: ${providerId}`);
    }
    if (provider.parallelDirect !== undefined && typeof provider.parallelDirect !== 'boolean') {
      throw new Error(`Invalid parallel direct setting for image provider: ${providerId}`);
    }
    if (provider.extractor === 'ocr') {
      if (
        !provider.ocr ||
        !Number.isFinite(provider.ocr.cacheTtlMs) || provider.ocr.cacheTtlMs <= 0 ||
        !provider.ocr.languageDataVersion ||
        !Number.isSafeInteger(provider.ocr.workerCount) || provider.ocr.workerCount <= 0 ||
        !provider.ocr.workerCacheMethod ||
        !provider.ocr.profiles ||
        Object.keys(provider.ocr.profiles).length === 0 ||
        Object.values(provider.ocr.profiles).some(isInvalidTimestampProfile)
      ) {
        throw new Error(`Invalid OCR configuration for image provider: ${providerId}`);
      }
    } else if (provider.ocr !== null) {
      throw new Error(`Unexpected OCR configuration for image provider: ${providerId}`);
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

    const provider = providers[resource.providerId];
    if (provider.extractor === 'ocr') {
      if (!resource.ocrProfileId || !provider.ocr?.profiles[resource.ocrProfileId]) {
        throw new Error(`Unknown OCR profile for image resource: ${resourceId}`);
      }
    } else if (resource.ocrProfileId !== null) {
      throw new Error(`Unexpected OCR profile for image resource: ${resourceId}`);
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
    const provider = providers[resource.providerId];
    if (provider.extractor === 'ocr') {
      if (!resource.ocrProfileId || !provider.ocr?.profiles[resource.ocrProfileId]) {
        throw new Error(`Unknown OCR profile for dynamic resource: ${resource.id}`);
      }
    } else if (resource.ocrProfileId !== null) {
      throw new Error(`Unexpected OCR profile for dynamic resource: ${resource.id}`);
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

export const getImageResourceConfig = (resourceId: string | undefined) => {
  const resource = resourceId ? imageResources[resourceId] : undefined;
  if (!resource) return undefined;

  const provider = (imageProviders as Readonly<Record<string, ImageProviderConfig>>)[resource.providerId];
  if (!provider) return undefined;

  return {
    ...resource,
    headers: resource.headers ?? provider.headers,
    proxy: provider.proxy,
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
  origin: string;
  extractor: ImageTimestampExtractor;
  ocr: ResolvedImageOcrConfig | null;
  requestTimeoutMs: number;
  maxImageBytes: number;
  contentTypeFallback: string | null;
  headers: Record<string, string>;
  proxy: boolean;
  parallelDirect: boolean;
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
  const origin = resource ? new URL(resource.url).origin : dynamicResource?.origin;
  if (!providerId || !origin) return null;

  const provider = providers[providerId];
  if (!provider) return null;
  const ocrProfileId = resource?.ocrProfileId ?? dynamicResource?.ocrProfileId ?? null;
  const ocrProfile = ocrProfileId ? provider.ocr?.profiles[ocrProfileId] : undefined;
  if (provider.extractor === 'ocr' && !ocrProfile) {
    throw new Error(`Missing OCR profile for image resource: ${resourceId ?? dynamicResource?.id}`);
  }
  const ocr = provider.ocr && ocrProfile && ocrProfileId
    ? {
      cacheTtlMs: provider.ocr.cacheTtlMs,
      languageDataVersion: provider.ocr.languageDataVersion,
      workerCount: provider.ocr.workerCount,
      workerCacheMethod: provider.ocr.workerCacheMethod,
      profileId: ocrProfileId,
      profile: ocrProfile,
    }
    : null;
  return {
    resourceId: resourceId ?? dynamicResource!.id,
    providerId,
    origin,
    extractor: provider.extractor,
    ocr,
    requestTimeoutMs: provider.requestTimeoutMs,
    maxImageBytes: provider.maxImageBytes,
    contentTypeFallback: provider.contentTypeFallback,
    headers: resource?.headers ?? provider.headers,
    proxy: provider.proxy,
    parallelDirect: provider.parallelDirect === true &&
      !provider.proxy &&
      Object.keys(resource?.headers ?? provider.headers).length === 0,
    freshness: provider.freshness,
    unavailableImageHashes: provider.unavailableImageHashes,
  };
};

const placeDefinitions: PlaceDefinition[] = [
  {
    name: 'Cotos',
    webcams: [
      {
        name: 'Puerto de Cotos',
        providerName: 'DGT',
        providerImage: 'SG-615 PK 6.7 D',
        imageResourceId: 'dgt.161042',
      },
      {
        name: 'Parada de autobús',
        providerName: 'Venta Marcelino',
        providerImage: 'Venta Marcelino Oeste',
        imageResourceId: 'meteocercedilla.webcam-oeste',
      },
      {
        name: 'Helipuerto',
        providerName: 'Venta Marcelino',
        providerImage: 'Venta Marcelino Sur',
        imageResourceId: 'meteocercedilla.webcam-sur',
      },
      {
        name: 'Refugio',
        providerName: 'Venta Marcelino',
        providerImage: 'Venta Marcelino Norte',
        imageResourceId: 'meteocercedilla.webcam-norte',
      },
    ],
    socialNetwork: {twitter: 'VentaMarcelino'},
    publicTransport: [
      {id: '8_09196', type: PublicTransportType.BUS, direction: PublicTransportDirection.UP},
      {id: '8_09198', type: PublicTransportType.BUS, direction: PublicTransportDirection.DOWN},
      {id: '5_23', type: PublicTransportType.TRAIN, direction: PublicTransportDirection.BOTH},
    ],
    weather: [
      {type: 'Temperatura', imageResourceId: 'meteocercedilla.weather-temperature'},
      {type: 'Velocidad del viento', imageResourceId: 'meteocercedilla.weather-wind'},
      {type: 'Precipitaciones', imageResourceId: 'meteocercedilla.weather-rain'},
    ],
  },
  {
    name: 'Navacerrada',
    webcams: [
      {
        name: 'Puerto de Navacerrada',
        providerName: 'DGT',
        providerImage: 'CL-601 PK 24 C',
        imageResourceId: 'dgt.163996',
      },
      {
        name: 'Pista El Telégrafo',
        providerName: 'SkiNavacerrada',
        providerImage: 'El Telégrafo',
        imageResourceId: 'puertonavacerrada.telegrafo-webcam',
      },
      {
        name: 'Estacion de Tren',
        providerName: 'Meteosierra',
        providerImage: 'Puerto de Navacerrada',
        imageResourceId: 'meteosierra.puerto-webcam',
      },
      {
        name: 'Pica de nieve',
        providerName: 'Meteosierra',
        providerImage: 'Webcam Telégrafo',
        imageResourceId: 'meteosierra.telegrafo-webcam',
      },
      {
        name: 'Fuente de los Geólogos',
        providerName: 'DGT',
        providerImage: 'M-601 PK 18.5 D',
        imageResourceId: 'dgt.161041',
      },
      {
        name: 'El Ventorillo',
        providerName: 'DGT',
        providerImage: 'M-601 PK 15.6 D',
        imageResourceId: 'dgt.161040',
      },
      {
        name: 'La Fonda Real',
        providerName: 'DGT',
        providerImage: 'M-601 PK 12.7 C',
        imageResourceId: 'dgt.168411',
      },
      {
        name: 'Cruce M-601, M-607, M-614',
        providerName: 'DGT',
        providerImage: 'M-601 PK 12.5 C',
        imageResourceId: 'dgt.163994',
      },
    ],
    socialNetwork: {twitter: 'SkiNavacerrada'},
    infoNieve: 26,
    publicTransport: [
      {id: '8_09195', type: PublicTransportType.BUS, direction: PublicTransportDirection.UP},
      {id: '8_09199', type: PublicTransportType.BUS, direction: PublicTransportDirection.DOWN},
      {id: '5_63', type: PublicTransportType.TRAIN, direction: PublicTransportDirection.BOTH},
    ],
    weather: [
      {type: 'Hotel Corzo', imageResourceId: 'meteosierra.weather-hotel-corzo'},
      {type: 'Aemet', value: 'navacerrada-id28093'},
    ],
  },
  {
    name: 'Valdesquí',
    webcams: [
      {
        name: 'Aparcamiento',
        providerName: 'Valdesquí',
        providerImage: 'Aparcamiento',
        imageResourceId: 'valdesqui.parking',
      },
      {
        name: 'Pradera',
        providerName: 'Valdesquí',
        providerImage: 'Valdesquí 1800',
        imageResourceId: 'valdesqui.pradera',
      },
      {
        name: 'Bola del mundo',
        providerName: 'Valdesquí',
        providerImage: 'Bola del mundo',
        imageResourceId: 'valdesqui.bola-del-mundo',
      },
      {
        name: 'Estadio',
        providerName: 'Valdesquí',
        providerImage: 'Estadio',
        imageResourceId: 'valdesqui.estadio',
        unavailableReason: 'La cámara está fuera de servicio.',
      },
    ],
    socialNetwork: {twitter: 'ValdesquiCotos'},
    infoNieve: 27,
    publicTransport: [
      {id: '8_09197', type: PublicTransportType.BUS, direction: PublicTransportDirection.BOTH},
    ],
    weather: [],
  },
];

const places: Place[] = placeDefinitions.map((place) => ({
  ...place,
  webcams: place.webcams.map((webcam) => ({
    ...webcam,
    url: getImageResourceUrl(webcam.imageResourceId),
  })),
  weather: place.weather.map((weather) => {
    if (weather.imageResourceId) {
      return {...weather, value: getImageResourceUrl(weather.imageResourceId)};
    }
    if ('value' in weather) return weather;
    throw new Error(`Missing image resource ID for weather source: ${weather.type}`);
  }),
}));

const sortedPlaces = [places[1], places[0], places[2]];

export default sortedPlaces;

export const placesWithInfoNieve = places.filter((place) => place.infoNieve !== undefined);

validateImagePipelineConfig(imageProviders, imageResources, dynamicImageResources);
validateImageResourceReferences(places, imageResources, dynamicImageResources);