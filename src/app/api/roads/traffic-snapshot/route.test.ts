import {beforeEach, describe, expect, it, vi} from 'vitest';
import {GET} from './route';

const {
  getPMVDatosMock,
  getRoadIncidentsMock,
  getRoadPanelsMock,
} = vi.hoisted(() => ({
  getPMVDatosMock: vi.fn(),
  getRoadIncidentsMock: vi.fn(),
  getRoadPanelsMock: vi.fn(),
}));

vi.mock('@/lib/dgt/etrafficApi', () => ({
  getPMVDatos: getPMVDatosMock,
}));

vi.mock('@/lib/dgt/roadIncidents', () => ({
  buildRoadTrafficSnapshot: vi.fn((incidents, panels, pmvData) => [
    {id: `incident:${incidents[0].id}`, type: 'incident'},
    {id: `pmv:${panels[0].idPMV}`, type: 'pmv', pmvData},
  ]),
  getRoadIncidents: getRoadIncidentsMock,
  getRoadPanels: getRoadPanelsMock,
}));

describe('GET /api/roads/traffic-snapshot', () => {
  beforeEach(() => {
    getRoadIncidentsMock.mockReset().mockResolvedValue([{id: 'incident-1'}]);
    getRoadPanelsMock.mockReset().mockResolvedValue([{idPMV: 'panel-1'}]);
    getPMVDatosMock.mockReset().mockResolvedValue({
      pmvDatos: [{idPMV: 'panel-1', alternancias: []}],
    });
  });

  it('returns a fresh snapshot of incidents and PMVs without caching', async () => {
    const response = await GET();

    expect(response.headers.get('Cache-Control')).toBe('no-store');
    await expect(response.json()).resolves.toEqual([
      {id: 'incident:incident-1', type: 'incident'},
      {
        id: 'pmv:panel-1',
        type: 'pmv',
        pmvData: [{idPMV: 'panel-1', alternancias: []}],
      },
    ]);
  });
});
