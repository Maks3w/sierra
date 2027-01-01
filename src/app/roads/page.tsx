import AutoRefresh from '@/components/AutoRefresh';
import DgtPmv from '@/components/dgt/DgtPmv';
import WebcamCard from '@/components/WebcamCard';
import Section from '@/components/Section';
import CardTitle from '@/components/CardTitle';
import UnavailableItems from '@/components/UnavailableItems';
import DgtIncidentCard from '@/components/dgt/DgtIncidentCard';
import RoadLocationMapLink from '@/components/dgt/RoadLocationMapLink';
import UnavailableResourcesSummary from '@/components/UnavailableResourcesSummary';
import {getPMVDatos, type TrafficEquipment} from '@/lib/dgt/etrafficApi';
import {
  getRoadCameras,
  getRoadIncidents,
  getRoadPanels,
  hasPanelContent,
} from '@/lib/dgt/roadIncidents';
import {formatShortTime} from '@/lib/viewHelpers/dateHelpers';
import {UnavailableResourcesProvider} from '@/components/UnavailableResources';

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
    loadOrNull('cameras', getRoadCameras),
  ]);

  return (
    <UnavailableResourcesProvider>
    <AutoRefresh interval={REFRESH_INTERVAL}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-2">
          <h1 className="text-2xl font-bold">Carreteras</h1>
          <UnavailableResourcesSummary resources={[
            ...(panels ? [{
              category: 'pmv' as const,
              singularLabel: 'PMV activo',
              pluralLabel: 'PMV activos',
              total: panels.active.length + panels.empty.length,
              unavailableCount: panels.empty.length,
            }] : []),
            ...(cameras ? [{
              category: 'camera' as const,
              singularLabel: 'cámara activa',
              pluralLabel: 'cámaras activas',
              total: cameras.length,
            }] : []),
          ]}/>
        </div>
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
      {(cameras === null || cameras.length > 0) && (
        <Section title="Cámaras">
          {cameras === null && <p role="alert">No se han podido cargar las cámaras.</p>}
          {cameras?.map(({camera, webcam}) => (
            <WebcamCard
              key={camera.idCamara}
              webcam={webcam}
              title={renderLocation('Cámara', camera)}
              href={`/roads/carousel?camera=${encodeURIComponent(camera.idCamara)}`}
              linkLabel={`Ampliar cámara ${camera.carretera} PK ${camera.pk}`}
              prefetch={false}
            />
          ))}
        </Section>
      )}
      <UnavailableItems
        panels={panels?.empty.map(({panel}) => ({
          id: `pmv-${panel.idPMV}`,
          card: (
            <div className="bg-gray-800 rounded-lg shadow-md overflow-hidden">
              <CardTitle category="pmv">{renderLocation('PMV', panel)}</CardTitle>
              <DgtPmv urlBase={panels?.urlBase ?? ''}/>
            </div>
          ),
        }))}
      />
    </AutoRefresh>
    </UnavailableResourcesProvider>
  );
}
