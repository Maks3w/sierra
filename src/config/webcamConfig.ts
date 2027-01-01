import {PSM} from 'tesseract.js';
import type {CameraTimestampCategory} from '@/types/Places';

export interface TimestampPreprocessPass {
  threshold?: number;
  normalize?: boolean;
  negate?: boolean;
}

export interface CameraTimestampProfile {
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

const timestampCategories: Readonly<Record<string, CameraTimestampProfile>> = {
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

const providerTimestampCategories: Readonly<Record<string, CameraTimestampCategory>> = {
  DGT: 'dgt_bottom_right',
  'Valdesquí': 'valdesqui_top_timestamp',
  'Venta Marcelino': 'meteocercedilla_top_left',
  Meteosierra: 'meteosierra_top_right',
};

const resourceTimestampCategories: Readonly<Record<string, string>> = {
  'meteocercedilla.com/estacion/heatchillcomp.png': 'meteocercedilla_weather_bottom',
  'meteocercedilla.com/estacion/wspeeddaycomp.png': 'meteocercedilla_weather_bottom',
  'meteocercedilla.com/estacion/rainday.png': 'meteocercedilla_weather_bottom',
  'meteosierra.com/weewx/puerto/banner.png': 'meteosierra_weather_bottom',
};

const lastModifiedHosts: readonly string[] = ['puertonavacerrada.com'];

interface DynamicCameraUrlPattern {
  origin: string;
  pathname: RegExp;
  timestampCategory?: CameraTimestampCategory;
  fullFrameOcrFallback?: boolean;
  unavailablePlaceholderText?: string;
}

const dynamicCameraUrlPatterns = [
  {
    origin: 'https://etraffic.dgt.es',
    pathname: /^\/camarasEtraffic\/\d+\.jpg$/,
    timestampCategory: 'dgt_bottom_right',
    fullFrameOcrFallback: true,
    unavailablePlaceholderText: 'imagen no disponible',
  },
] satisfies readonly DynamicCameraUrlPattern[];

export const webcamConfig = {
  dynamicCameraUrlPatterns,
  freshness: {
    maxAgeMs: 60 * 60 * 1000,
    maxFutureSkewMs: 5 * 60 * 1000,
    veryOldThresholdMs: 365 * 24 * 60 * 60 * 1000,
    timeZone: 'Europe/Madrid',
  },
  timestamp: {
    cacheTtlMs: 5 * 60 * 1000,
    fetchTimeoutMs: 9000,
    languageDataVersion: '4.0.0_best_int',
    workerCount: 1,
    workerCacheMethod: 'none',
    defaultPageSegmentation: PSM.SINGLE_LINE,
    ocrCharacters: '0123456789/:- ',
    categories: timestampCategories,
    providerCategories: providerTimestampCategories,
    resourceCategories: resourceTimestampCategories,
  },
  availability: {
    requestTimeoutMs: 4000,
    lastModifiedHosts,
  },
} as const;
