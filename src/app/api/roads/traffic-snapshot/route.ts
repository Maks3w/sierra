import {getPMVDatos} from '@/lib/dgt/etrafficApi';
import {
  buildRoadTrafficSnapshot,
  getRoadIncidents,
  getRoadPanels,
} from '@/lib/dgt/roadIncidents';

export const revalidate = 0;

export async function GET() {
  const [incidents, panels, panelData] = await Promise.all([
    getRoadIncidents(),
    getRoadPanels(),
    getPMVDatos(),
  ]);
  const snapshot = buildRoadTrafficSnapshot(
    incidents,
    panels,
    panelData.pmvDatos,
    panelData.urlBase,
  );

  return Response.json(snapshot, {
    headers: {'Cache-Control': 'no-store'},
  });
}
