import {
  filterEquipmentByBounds,
  filterSituationsByBounds,
  getFilteredData,
  getPMVs,
  type SituationRecord,
  type PMVData,
  type TrafficPanel,
} from './etrafficApi';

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

export interface RoadTrafficSnapshotItem {
  id: string;
  type: 'incident' | 'pmv';
  title: string;
  details: string;
  fingerprint: string;
  image?: string;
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
    const displayedAlternations = data?.alternancias.map((alternation) => ({
      leftPictogram: isVisiblePictogram(
        alternation.graficos.find((graphic) => graphic.subpanel === 1)?.pictograma,
      ),
      message: alternation.textos
        .find((text) => text.subpanel === 2)
        ?.texto.replaceAll('XXXXXXXXXXXX', '') ?? '',
      rightPictogram: isVisiblePictogram(
        alternation.graficos.find((graphic) => graphic.subpanel === 3)?.pictograma,
      ),
    })) ?? [];
    const details = [
      `PK ${panel.pk}`,
      ...displayedAlternations.map(({message, leftPictogram, rightPictogram}) => (
        [
          message || null,
          leftPictogram ? `Icono izq. ${leftPictogram}` : null,
          rightPictogram ? `Icono der. ${rightPictogram}` : null,
        ].filter((detail): detail is string => detail !== null).join(' ')
      )).filter(Boolean),
    ];
    const imagePictogram = displayedAlternations
      .flatMap(({leftPictogram, rightPictogram}) => [leftPictogram, rightPictogram])
      .find((pictogram): pictogram is string => Boolean(pictogram));

    return {
      id: `pmv:${panel.idPMV}`,
      type: 'pmv' as const,
      title: `PMV - ${panel.carretera}`,
      details: details.join(' · '),
      ...(imagePictogram && pictogramUrlBase
        ? {image: `${pictogramUrlBase.replace(/\/+$/, '')}/${encodeURIComponent(imagePictogram)}.png`}
        : {}),
      fingerprint: JSON.stringify([
        panel.carretera,
        panel.pk,
        displayedAlternations,
      ]),
    };
  }),
];
