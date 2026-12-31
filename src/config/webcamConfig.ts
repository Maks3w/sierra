import {PSM} from 'tesseract.js';

export interface CameraTimestampProfile {
  crop: readonly [left: number, top: number, width: number, height: number];
  scale: number;
  threshold?: number;
  pageSegmentation: typeof PSM.SINGLE_LINE | typeof PSM.SINGLE_WORD;
}

const timestampProfiles: Readonly<Record<string, CameraTimestampProfile>> = {
  'etraffic.dgt.es': {
    crop: [0.64, 0.8, 0.35, 0.12],
    scale: 5,
    threshold: 160,
    pageSegmentation: PSM.SINGLE_LINE,
  },
  'valdesqui.es': {
    crop: [0, 0, 0.38, 0.08],
    scale: 3,
    threshold: 150,
    pageSegmentation: PSM.SINGLE_LINE,
  },
  'meteocercedilla.com': {
    crop: [0, 0, 0.33, 0.05],
    scale: 4,
    pageSegmentation: PSM.SINGLE_WORD,
  },
  'meteosierra.com': {
    crop: [0.7, 0, 0.3, 0.08],
    scale: 4,
    threshold: 150,
    pageSegmentation: PSM.SINGLE_LINE,
  },
};

const placeholderSizes: Readonly<Partial<Record<string, number>>> = {
  'etraffic.dgt.es': 32634,
  'valdesqui.es': 89746,
};
const lastModifiedHosts: readonly string[] = ['puertonavacerrada.com'];

export const webcamConfig = {
  freshness: {
    maxAgeMs: 60 * 60 * 1000,
    maxFutureSkewMs: 5 * 60 * 1000,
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
    profiles: timestampProfiles,
  },
  availability: {
    requestTimeoutMs: 4000,
    placeholderSizes,
    lastModifiedHosts,
  },
} as const;
