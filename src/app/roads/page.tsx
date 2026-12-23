import DgtPmv from '@/components/dgt/DgtPmv';
import WebcamImage from '@/components/WebcamImage';
import Section from '@/components/Section';
import CardTitle from '@/components/CardTitle';
import DgtIncidentCard from '@/components/dgt/DgtIncidentCard';
import RoadLocationMapLink from '@/components/dgt/RoadLocationMapLink';
import {
  filterEquipmentByBounds,
  getCamaras,
  getPMVDatos,
} from '@/lib/dgt/etrafficApi';
import {
  getRoadIncidents,
  getRoadPanels,
  ROAD_ROUTES,
  ROAD_VIEW_BOUNDS,
} from '@/lib/dgt/roadIncidents';

export const revalidate = 0;

export default async function PmvPage() {
  const [incidents, cameraData, panels, panelData] = await Promise.all([
    getRoadIncidents(),
    getCamaras(),
    getRoadPanels(),
    getPMVDatos(),
  ]);
  const cameras = filterEquipmentByBounds(cameraData.camaras, ROAD_VIEW_BOUNDS)
    .filter((camera) => ROAD_ROUTES.includes(camera.carretera));
  return (
    <>
      <Section>
        {incidents.map((item) => (
          <DgtIncidentCard incident={item} key={item.id}/>
        ))}
      </Section>
      <hr className="my-6"/>
      <Section>
        {panels.map((panel) => (
          <div className="bg-gray-800 rounded-lg shadow-md overflow-hidden" key={panel.idPMV}>
            <CardTitle category="pmv">
              <RoadLocationMapLink
                road={panel.carretera}
                kilometerPoint={panel.pk}
                latitude={panel.coordY}
                longitude={panel.coordX}
              >
                PMV - {panel.carretera} PK {panel.pk}
              </RoadLocationMapLink>
            </CardTitle>
            <DgtPmv
              panel={panelData.pmvDatos.find((data) => String(data.idPMV) === String(panel.idPMV))}
              urlBase={panelData.urlBase}
            />
          </div>
        ))}
      </Section>
      <hr className="my-6"/>
      <Section>
        {cameras.map((camera) => (
          <div className="bg-gray-800 rounded-lg shadow-md overflow-hidden" key={camera.idCamara}>
            <CardTitle category="camera">
              <RoadLocationMapLink
                road={camera.carretera}
                kilometerPoint={camera.pk}
                latitude={camera.coordY}
                longitude={camera.coordX}
              >
                Cámara - {camera.carretera} PK {camera.pk}
              </RoadLocationMapLink>
            </CardTitle>
            <div className="aspect-w-16 aspect-h-9 relative text-center">
              <WebcamImage webcam={{
                name: camera.carretera,
                providerName: 'DGT',
                providerImage: `${camera.carretera} PK ${camera.pk}`,
                refreshInterval: 5,
                delayTime: 10,
                url: new URL(`${camera.idCamara}.jpg`, cameraData.urlBase).toString(),
              }}/>
            </div>
          </div>
        ))}
      </Section>
    </>
  );
}
