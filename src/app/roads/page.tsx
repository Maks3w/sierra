import DgtPmv from '@/components/dgt/DgtPmv';
import WebcamImage from '@/components/WebcamImage';
import Section from '@/components/Section';
import {
  filterEquipmentByBounds,
  filterSituationsByBounds,
  getCamaras,
  getFilteredData,
  getPMVDatos,
  getPMVs,
} from '@/lib/dgt/etrafficApi';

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
          <article className="bg-gray-800 rounded-lg shadow-md overflow-hidden" key={item.id}>
            <h2 className="text-lg font-semibold p-4 bg-gray-700 text-white">
              {item.causa} - {item.carretera}
            </h2>
            <div className="p-4 text-white">
              <p>{item.subtipoVialidad || item.subcausa}</p>
              {(item.municipioIni || item.provinciaIni) && (
                <p>{[item.municipioIni, item.provinciaIni].filter(Boolean).join(', ')}</p>
              )}
              {item.pkIni !== null && (
                <p>
                  PK {item.pkIni}
                  {item.pkFin !== null && item.pkFin !== item.pkIni && `–${item.pkFin}`}
                </p>
              )}
              <p>{item.fechaInicio}</p>
            </div>
          </article>
        ))}
      </Section>
      <hr className="my-6"/>
      <Section>
        {panels.map((panel) => (
          <div className="bg-gray-800 rounded-lg shadow-md overflow-hidden" key={panel.idPMV}>
            <h2 className="text-lg font-semibold p-4 bg-gray-700 text-white">
              PMV - {panel.carretera} PK {panel.pk}
            </h2>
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
            <h2 className="text-lg font-semibold p-4 bg-gray-700 text-white">
              Cámara - {camera.carretera} PK {camera.pk}
            </h2>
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
