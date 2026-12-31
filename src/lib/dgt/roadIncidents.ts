import {
  filterEquipmentByBounds,
  filterSituationsByBounds,
  getCamaras,
  getFilteredData,
  getPMVs,
  type SituationRecord,
  type PMVData,
  type TrafficCamera,
  type TrafficPanel,
} from './etrafficApi';
import type {Webcam} from '@/types/Places';

export const ROAD_ROUTES = [
  'CL-601',
  'M-601',
  'SG-615',
  'M-604',
  'M-614',
  'A-6',
  'M-607',
];

export const ROAD_VIEW_BOUNDS = {
  north: 40.9,
  east: -3.7,
  south: 40.7,
  west: -4.1,
};

export const getRoadIncidents = async (): Promise<SituationRecord[]> => {
  const situations = await getFilteredData();

  return filterSituationsByBounds(situations, ROAD_VIEW_BOUNDS)
    .filter((incident) => ROAD_ROUTES.includes(incident.carretera));
};

export const getRoadPanels = async (): Promise<TrafficPanel[]> => {
  const panels = await getPMVs();

  return filterEquipmentByBounds(panels, ROAD_VIEW_BOUNDS)
    .filter((panel) => ROAD_ROUTES.includes(panel.carretera));
};

export interface RoadCamera {
  camera: TrafficCamera;
  webcam: Webcam;
}

export const getRoadCameras = async (): Promise<RoadCamera[]> => {
  const {camaras, urlBase} = await getCamaras();

  return filterEquipmentByBounds(camaras, ROAD_VIEW_BOUNDS)
    .filter((camera) => ROAD_ROUTES.includes(camera.carretera))
    .map((camera) => ({
      camera,
      webcam: {
        name: camera.carretera,
        providerName: 'DGT',
        providerImage: `${camera.carretera} PK ${camera.pk}`,
        refreshInterval: 5,
        delayTime: 10,
        url: new URL(`${camera.idCamara}.jpg`, urlBase).toString(),
      },
    }));
};

export interface RoadTrafficSnapshotItem {
  id: string;
  type: 'incident' | 'pmv';
  title: string;
  details: string;
  fingerprint: string;
  icons?: string[];
}

const getPkLabel = (pkIni?: number | null, pkFin?: number | null): string | null => {
  if (pkIni === null || pkIni === undefined) {
    return pkFin === null || pkFin === undefined ? null : `PK ${pkFin}`;
  }
  if (pkFin === null || pkFin === undefined || pkFin === pkIni) {
    return `PK ${pkIni}`;
  }

  return `PK ${pkIni}–${pkFin}`;
};

const getDirectionLabel = (direction?: string | null): string | null => {
  switch (direction) {
    case 'both':
      return 'Ambos sentidos';
    case 'positive':
      return 'Sentido creciente';
    case 'negative':
      return 'Sentido decreciente';
    default:
      return direction ?? null;
  }
};

const isVisiblePictogram = (pictogram?: string): string | null => (
  pictogram && pictogram !== '0' && !pictogram.includes('--') ? pictogram : null
);

const getDisplayedAlternations = (data?: PMVData) => data?.alternancias.map((alternation) => ({
  leftPictogram: isVisiblePictogram(
    alternation.graficos.find((graphic) => graphic.subpanel === 1)?.pictograma,
  ),
  message: alternation.textos
    .find((text) => text.subpanel === 2)
    ?.texto.replaceAll('XXXXXXXXXXXX', '').trim() ?? '',
  rightPictogram: isVisiblePictogram(
    alternation.graficos.find((graphic) => graphic.subpanel === 3)?.pictograma,
  ),
})) ?? [];

export const hasPanelContent = (data?: PMVData): boolean => (
  getDisplayedAlternations(data).some(({leftPictogram, message, rightPictogram}) => (
    Boolean(leftPictogram || message || rightPictogram)
  ))
);

export const buildRoadTrafficSnapshot = (
  incidents: SituationRecord[],
  panels: TrafficPanel[],
  panelData: PMVData[],
  pictogramUrlBase: string,
): RoadTrafficSnapshotItem[] => [
  ...incidents.map((incident) => {
    const fingerprint = JSON.stringify([
      incident.causa,
      incident.subcausa ?? null,
      incident.subtipoVialidad ?? null,
      incident.carretera,
      incident.pkIni ?? null,
      incident.pkFin ?? null,
      incident.sentido ?? null,
      incident.fuente ?? null,
    ]);
    const details = [
      getPkLabel(incident.pkIni, incident.pkFin),
      incident.subcausa,
      incident.subtipoVialidad === incident.subcausa ? null : incident.subtipoVialidad,
      getDirectionLabel(incident.sentido),
      incident.fuente ? `Fuente: ${incident.fuente}` : null,
    ].filter((detail): detail is string => Boolean(detail));

    return {
      id: `incident:${incident.id}`,
      type: 'incident' as const,
      title: `${incident.causa} - ${incident.carretera}`,
      details: details.join(' · '),
      fingerprint,
    };
  }),
  ...panels.map((panel) => {
    const data = panelData.find((item) => String(item.idPMV) === String(panel.idPMV));
    const displayedAlternations = getDisplayedAlternations(data);
    const details = displayedAlternations
      .map(({message}) => message)
      .filter(Boolean)
      .join('\n');
    const icons = displayedAlternations
      .flatMap(({leftPictogram, rightPictogram}) => [leftPictogram, rightPictogram])
      .filter((pictogram): pictogram is string => Boolean(pictogram));

    return {
      id: `pmv:${panel.idPMV}`,
      type: 'pmv' as const,
      title: `PMV - ${panel.carretera} · PK ${panel.pk}`,
      details,
      ...(icons.length > 0 && pictogramUrlBase ? {icons} : {}),
      fingerprint: JSON.stringify([
        panel.carretera,
        panel.pk,
        displayedAlternations,
      ]),
    };
  }),
];
