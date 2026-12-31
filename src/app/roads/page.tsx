import Link from 'next/link';
import AutoRefresh from '@/components/AutoRefresh';
import DgtPmv from '@/components/dgt/DgtPmv';
import WebcamImage from '@/components/WebcamImage';
import Section from '@/components/Section';
import CardTitle from '@/components/CardTitle';
import UnavailableItems from '@/components/UnavailableItems';
import WebcamAge from '@/components/WebcamAge';
import DgtIncidentCard from '@/components/dgt/DgtIncidentCard';
import RoadLocationMapLink from '@/components/dgt/RoadLocationMapLink';
import {getPMVDatos, type TrafficEquipment} from '@/lib/dgt/etrafficApi';
import {
  getRoadCameras,
  getRoadIncidents,
  getRoadPanels,
  hasPanelContent,
} from '@/lib/dgt/roadIncidents';
import {formatShortTime} from '@/lib/viewHelpers/dateHelpers';
import {getCameraAgeMinutes} from '@/lib/webcams/cameraTimestamp';
import {splitByAvailability} from '@/lib/webcams/availability';

export const revalidate = 0;

const REFRESH_INTERVAL = 60;

const loadPanels = async () => {
  const [panels, {pmvDatos, urlBase}] = await Promise.all([getRoadPanels(), getPMVDatos()]);
  const panelsWithData = panels.map((panel) => ({
    panel,
    data: pmvDatos.find((data) => String(data.idPMV) === String(panel.idPMV)),
  }));

  return {
    urlBase,
    active: panelsWithData.filter(({data}) => hasPanelContent(data)),
    empty: panelsWithData.filter(({data}) => !hasPanelContent(data)),
  };
};

const loadCameras = async () => {
  const {available, unavailable} = await splitByAvailability(
    await getRoadCameras(),
    ({webcam}) => webcam,
  );
  return {
    available: await Promise.all(available.map(async (item) => ({
      ...item,
      ageMinutes: await getCameraAgeMinutes(item.webcam.url, item.webcam.headers),
    }))),
    unavailable,
  };
};

/** Keeps one failing DGT request from taking down the rest of the page. */
const loadOrNull = async <T, >(name: string, load: () => Promise<T>): Promise<T | null> => {
  try {
    return await load();
  } catch (error) {
    console.error(`Failed to load the road ${name}:`, error);
    return null;
  }
};

const renderLocation = (label: string, {carretera, pk, coordX, coordY}: TrafficEquipment) => (
  <RoadLocationMapLink road={carretera} kilometerPoint={pk} latitude={coordY} longitude={coordX}>
    {label} - {carretera} PK {pk}
  </RoadLocationMapLink>
);

export default async function PmvPage() {
  const [incidents, panels, cameras] = await Promise.all([
    loadOrNull('incidents', getRoadIncidents),
    loadOrNull('panels', loadPanels),
    loadOrNull('cameras', loadCameras),
  ]);

  return (
    <>
      <AutoRefresh interval={REFRESH_INTERVAL}/>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4">
        <h1 className="text-2xl font-bold">Carreteras</h1>
        <p className="text-sm text-gray-300">Consulta realizada a las {formatShortTime(new Date())}</p>
      </div>
      <Section title="Incidencias">
        {incidents === null && <p role="alert">No se han podido cargar las incidencias.</p>}
        {incidents?.length === 0 && <p>Sin incidencias.</p>}
        {incidents?.map((item) => (
          <DgtIncidentCard incident={item} key={item.id}/>
        ))}
      </Section>
      {(panels === null || panels.active.length > 0) && (
        <Section title="Paneles de mensajes">
          {panels === null && <p role="alert">No se han podido cargar los paneles.</p>}
          {panels?.active.map(({panel, data}) => (
            <div className="bg-gray-800 rounded-lg shadow-md overflow-hidden" key={panel.idPMV}>
              <CardTitle category="pmv">{renderLocation('PMV', panel)}</CardTitle>
              <DgtPmv panel={data} urlBase={panels.urlBase}/>
            </div>
          ))}
        </Section>
      )}
      {(cameras === null || cameras.available.length > 0) && (
        <Section title="Cámaras">
          {cameras === null && <p role="alert">No se han podido cargar las cámaras.</p>}
          {cameras?.available.map(({camera, webcam, ageMinutes}) => (
            <div className="bg-gray-800 rounded-lg shadow-md overflow-hidden" key={camera.idCamara}>
              <CardTitle category="camera">{renderLocation('Cámara', camera)}</CardTitle>
              <Link
                href={`/roads/carousel?camera=${encodeURIComponent(camera.idCamara)}`}
                prefetch={false}
                aria-label={`Ampliar cámara ${camera.carretera} PK ${camera.pk}`}
                className="block relative text-center"
              >
                <WebcamImage webcam={webcam}/>
              </Link>
              <WebcamAge ageMinutes={ageMinutes}/>
            </div>
          ))}
        </Section>
      )}
      <UnavailableItems
        panels={panels?.empty.map(({panel}) => ({
          id: `pmv-${panel.idPMV}`,
          label: renderLocation('PMV', panel),
        }))}
        cameras={cameras?.unavailable.map(({camera}) => ({
          id: `camera-${camera.idCamara}`,
          label: renderLocation('Cámara', camera),
        }))}
      />
    </>
  );
}
