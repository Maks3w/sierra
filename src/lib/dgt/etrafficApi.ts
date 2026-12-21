const API_BASE = 'https://etraffic.dgt.es/etrafficWEB/api/cache';
export const CAMERA_IMAGE_BASE = 'https://etraffic.dgt.es/camarasEtraffic/';
export const PICTOGRAM_BASE = 'https://etraffic.dgt.es/estaticosEtraffic/Iconografia/pictogramas';
export const PANEL_BACKGROUND = 'https://etraffic.dgt.es/estaticosEtraffic/Iconografia/iconografiaGeneral/panel_cms.png';
const TIMEOUT = 9000;

export interface FilteredDataFilters {
  filtrosVia: string[];
  filtrosCausa: string[];
}

export interface SituationRecord {
  id: string;
  situationId: string;
  carretera: string;
  causa: string;
  fuente?: string | null;
  subcausa?: string | null;
  subtipoVialidad?: string | null;
  sentido?: string | null;
  fechaInicio?: string | null;
  pkIni?: number | null;
  pkFin?: number | null;
  provinciaIni?: string | null;
  municipioIni?: string | null;
  geometria: string;
}

export interface CoordinateBounds {
  north: number;
  east: number;
  south: number;
  west: number;
}

export interface TrafficEquipment {
  carretera: string;
  pk: number;
  coordX: number;
  coordY: number;
  sentido: string;
}

export interface TrafficCamera extends TrafficEquipment {
  idCamara: string;
}

export interface TrafficPanel extends TrafficEquipment {
  idPMV: string | number;
}

export interface CameraResponse {
  camaras: TrafficCamera[];
  urlBase: string;
}

export interface PMVGraphic {
  pictograma: string;
  subpanel: number;
}

export interface PMVText {
  texto: string;
  subpanel: number;
}

export interface PMVAlternation {
  alternancia: string;
  graficos: PMVGraphic[];
  textos: PMVText[];
}

export interface PMVData {
  idPMV: string | number;
  fechahora: string;
  alternancias: PMVAlternation[];
}

export interface PMVDataResponse {
  pmvDatos: PMVData[];
  urlBase: string;
}

export interface LegendResponse {
  leyenda: Record<string, Record<string, string[]>>;
  configuracion: Record<string, unknown>;
}

export interface Campaign {
  id: string;
  icono: string;
  mostrarBoton: boolean;
  filtrosSubcausa: string[] | null;
  filtrosSubtipoVialidad: string[] | null;
  titulos: Record<string, string>;
}

const DEFAULT_FILTERS: FilteredDataFilters = {
  filtrosVia: [],
  filtrosCausa: [],
};

const isRecord = (value: unknown): value is Record<string, unknown> => (
  typeof value === 'object' && value !== null && !Array.isArray(value)
);

const hasString = (value: Record<string, unknown>, key: string): boolean => (
  typeof value[key] === 'string'
);

const hasOptionalString = (value: Record<string, unknown>, key: string): boolean => (
  !(key in value) || value[key] === null || typeof value[key] === 'string'
);

const hasOptionalNumber = (value: Record<string, unknown>, key: string): boolean => (
  !(key in value) || value[key] === null || typeof value[key] === 'number'
);

export const decodeEtrafficResponse = (payload: string): unknown => {
  const binary = atob(payload);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0) ^ 0x66);
  return JSON.parse(new TextDecoder().decode(bytes));
};

const postEtrafficCache = async (endpoint: string, body?: unknown): Promise<unknown> => {
  const response = await fetch(`${API_BASE}/${endpoint}`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    ...(body === undefined ? {} : {body: JSON.stringify(body)}),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  const payload = await response.text();

  if (!response.ok) {
    throw new Error(`DGT API request failed (${response.status}): ${payload}`);
  }

  return decodeEtrafficResponse(payload);
};

const readArray = <T>(
  value: unknown,
  isItem: (item: unknown) => item is T,
  endpoint: string,
): T[] => {
  if (!Array.isArray(value) || !value.every(isItem)) {
    throw new Error(`DGT API response from ${endpoint} contained invalid data.`);
  }

  return value;
};

const isSituationRecord = (value: unknown): value is SituationRecord => (
  isRecord(value)
  && hasString(value, 'id')
  && hasString(value, 'situationId')
  && hasString(value, 'carretera')
  && hasString(value, 'causa')
  && hasOptionalString(value, 'fuente')
  && hasOptionalString(value, 'subcausa')
  && hasOptionalString(value, 'subtipoVialidad')
  && hasOptionalString(value, 'sentido')
  && hasOptionalString(value, 'fechaInicio')
  && hasOptionalNumber(value, 'pkIni')
  && hasOptionalNumber(value, 'pkFin')
  && hasOptionalString(value, 'provinciaIni')
  && hasOptionalString(value, 'municipioIni')
  && hasString(value, 'geometria')
);

const isTrafficEquipment = (value: unknown): value is TrafficEquipment => (
  isRecord(value)
  && hasString(value, 'carretera')
  && typeof value.pk === 'number'
  && typeof value.coordX === 'number'
  && typeof value.coordY === 'number'
  && hasString(value, 'sentido')
);

const isTrafficCamera = (value: unknown): value is TrafficCamera => (
  isRecord(value)
  && isTrafficEquipment(value)
  && hasString(value, 'idCamara')
);

const isTrafficPanel = (value: unknown): value is TrafficPanel => (
  isRecord(value)
  && isTrafficEquipment(value)
  && (typeof value.idPMV === 'string' || typeof value.idPMV === 'number')
);

const isPMVGraphic = (value: unknown): value is PMVGraphic => (
  isRecord(value) && hasString(value, 'pictograma') && typeof value.subpanel === 'number'
);

const isPMVText = (value: unknown): value is PMVText => (
  isRecord(value) && hasString(value, 'texto') && typeof value.subpanel === 'number'
);

const isPMVAlternation = (value: unknown): value is PMVAlternation => (
  isRecord(value)
  && hasString(value, 'alternancia')
  && Array.isArray(value.graficos)
  && value.graficos.every(isPMVGraphic)
  && Array.isArray(value.textos)
  && value.textos.every(isPMVText)
);

const isPMVData = (value: unknown): value is PMVData => (
  isRecord(value)
  && (typeof value.idPMV === 'string' || typeof value.idPMV === 'number')
  && hasString(value, 'fechahora')
  && Array.isArray(value.alternancias)
  && value.alternancias.every(isPMVAlternation)
);

export const getFilteredData = async (
  filters: FilteredDataFilters = DEFAULT_FILTERS,
): Promise<SituationRecord[]> => {
  const response = await postEtrafficCache('getFilteredData', filters);
  if (!isRecord(response)) {
    throw new Error('DGT API response from getFilteredData was not an object.');
  }

  return readArray(response.situationsRecords, isSituationRecord, 'getFilteredData');
};

export const getCamaras = async (): Promise<CameraResponse> => {
  const response = await postEtrafficCache('getCamaras');
  if (!isRecord(response)) {
    throw new Error('DGT API response from getCamaras was invalid.');
  }
  const urlBase = response.urlBase;
  if (typeof urlBase !== 'string') {
    throw new Error('DGT API response from getCamaras was invalid.');
  }

  return {
    camaras: readArray(response.camaras, isTrafficCamera, 'getCamaras'),
    urlBase,
  };
};

export const getPMVs = async (): Promise<TrafficPanel[]> => {
  const response = await postEtrafficCache('getPMVs');
  if (!isRecord(response)) {
    throw new Error('DGT API response from getPMVs was not an object.');
  }

  return readArray(response.pmv, isTrafficPanel, 'getPMVs');
};

export const getPMVDatos = async (): Promise<PMVDataResponse> => {
  const response = await postEtrafficCache('getPMVDatos');
  if (!isRecord(response)) {
    throw new Error('DGT API response from getPMVDatos was invalid.');
  }
  const urlBase = response.urlBase;
  if (typeof urlBase !== 'string') {
    throw new Error('DGT API response from getPMVDatos was invalid.');
  }

  return {
    pmvDatos: readArray(response.pmvDatos, isPMVData, 'getPMVDatos'),
    urlBase,
  };
};

const isStringArray = (value: unknown): value is string[] => (
  Array.isArray(value) && value.every((item) => typeof item === 'string')
);

const isStringArrayRecord = (
  value: unknown,
): value is Record<string, string[]> => (
  isRecord(value) && Object.values(value).every(isStringArray)
);

const isLegend = (
  value: unknown,
): value is Record<string, Record<string, string[]>> => (
  isRecord(value) && Object.values(value).every(isStringArrayRecord)
);

export const getLeyendaCache = async (): Promise<LegendResponse> => {
  const response = await postEtrafficCache('getLeyendaCache');
  if (
    !isRecord(response)
    || !isLegend(response.leyenda)
    || !isRecord(response.configuracion)
  ) {
    throw new Error('DGT API response from getLeyendaCache was invalid.');
  }

  return {
    leyenda: response.leyenda,
    configuracion: response.configuracion,
  };
};

const isCampaign = (value: unknown): value is Campaign => (
  isRecord(value)
  && hasString(value, 'id')
  && hasString(value, 'icono')
  && typeof value.mostrarBoton === 'boolean'
  && (value.filtrosSubcausa === null || isStringArray(value.filtrosSubcausa))
  && (value.filtrosSubtipoVialidad === null || isStringArray(value.filtrosSubtipoVialidad))
  && isRecord(value.titulos)
  && Object.values(value.titulos).every((title) => typeof title === 'string')
);

export const getCampanyas = async (): Promise<Campaign[]> => {
  const response = await postEtrafficCache('getCampanyas');
  if (!isRecord(response)) {
    throw new Error('DGT API response from getCampanyas was not an object.');
  }

  return readArray(response.campanyas, isCampaign, 'getCampanyas');
};

const isPosition = (value: unknown): value is [number, number] => (
  Array.isArray(value)
  && value.length >= 2
  && typeof value[0] === 'number'
  && typeof value[1] === 'number'
);

const isInsideBounds = (
  longitude: number,
  latitude: number,
  bounds: CoordinateBounds,
): boolean => (
  longitude >= bounds.west
  && longitude <= bounds.east
  && latitude >= bounds.south
  && latitude <= bounds.north
);

const segmentIntersectsBounds = (
  start: [number, number],
  end: [number, number],
  bounds: CoordinateBounds,
): boolean => {
  const deltaLongitude = end[0] - start[0];
  const deltaLatitude = end[1] - start[1];
  const p = [-deltaLongitude, deltaLongitude, -deltaLatitude, deltaLatitude];
  const q = [
    start[0] - bounds.west,
    bounds.east - start[0],
    start[1] - bounds.south,
    bounds.north - start[1],
  ];
  let minimum = 0;
  let maximum = 1;

  for (let index = 0; index < p.length; index += 1) {
    if (p[index] === 0) {
      if (q[index] < 0) return false;
      continue;
    }

    const ratio = q[index] / p[index];
    if (p[index] < 0) {
      minimum = Math.max(minimum, ratio);
    } else {
      maximum = Math.min(maximum, ratio);
    }
    if (minimum > maximum) return false;
  }

  return true;
};

const coordinatesIntersectBounds = (coordinates: unknown, bounds: CoordinateBounds): boolean => {
  if (!Array.isArray(coordinates)) return false;
  if (isPosition(coordinates)) {
    return isInsideBounds(coordinates[0], coordinates[1], bounds);
  }
  if (coordinates.every(isPosition)) {
    const positions = coordinates;
    return positions.some(([longitude, latitude]) => isInsideBounds(longitude, latitude, bounds))
      || positions.some((position, index) => (
        index > 0 && segmentIntersectsBounds(positions[index - 1], position, bounds)
      ));
  }

  return coordinates.some((child) => coordinatesIntersectBounds(child, bounds));
};

export const filterSituationsByBounds = (
  situations: SituationRecord[],
  bounds: CoordinateBounds,
): SituationRecord[] => situations.filter((situation) => {
  let geometry: unknown;
  try {
    geometry = JSON.parse(situation.geometria);
  } catch (error) {
    throw new Error(`Invalid geometry for DGT situation ${situation.id}.`, {cause: error});
  }

  return isRecord(geometry) && coordinatesIntersectBounds(geometry.coordinates, bounds);
});

export const filterEquipmentByBounds = <T extends TrafficEquipment>(
  equipment: T[],
  bounds: CoordinateBounds,
): T[] => equipment.filter(({coordX, coordY}) => (
  isInsideBounds(coordX, coordY, bounds)
));
