import DgtPmv from '@/components/dgt/DgtPmv';
import WebcamImage from '@/components/WebcamImage';
import Section from '@/components/Section';
import CardTitle from '@/components/CardTitle';
import DgtIncidentCard from '@/components/dgt/DgtIncidentCard';
import {
  filterEquipmentByBounds,
  filterSituationsByBounds,
  getCamaras,
  getFilteredData,
  getPMVDatos,
  getPMVs,
} from '@/lib/dgt/etrafficApi';

export const revalidate = 300;

const ROADS = [
  'CL-601',
  'M-601',
  'SG-615',
  'M-604',
  'M-614',
  'A-6',
  'M-607',
];

const ROAD_VIEW_BOUNDS = {
  north: 40.9,
  east: -3.7,
  south: 40.7,
  west: -4.1,
};

export default async function PmvPage() {
  const [situations, cameraData, allPanels, panelData] = await Promise.all([
    getFilteredData(),
    getCamaras(),
    getPMVs(),
    getPMVDatos(),
  ]);
  const incidents = filterSituationsByBounds(situations, ROAD_VIEW_BOUNDS)
    .filter((item) => ROADS.includes(item.carretera));
  const cameras = filterEquipmentByBounds(cameraData.camaras, ROAD_VIEW_BOUNDS)
    .filter((camera) => ROADS.includes(camera.carretera));
  const panels = filterEquipmentByBounds(allPanels, ROAD_VIEW_BOUNDS)
    .filter((panel) => ROADS.includes(panel.carretera));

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
              PMV - {panel.carretera} PK {panel.pk}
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
              Cámara - {camera.carretera} PK {camera.pk}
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
