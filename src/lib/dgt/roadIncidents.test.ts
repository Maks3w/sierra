import {describe, expect, it} from 'vitest';
import {buildRoadTrafficSnapshot} from './roadIncidents';

const panel = {
  idPMV: 'pmv-1',
  carretera: 'CL-601',
  pk: 7.8,
  coordX: -3.8,
  coordY: 40.8,
  sentido: '-',
};

describe('buildRoadTrafficSnapshot', () => {
  it('includes the first visible PMV pictogram as its notification image', () => {
    const snapshot = buildRoadTrafficSnapshot(
      [],
      [panel],
      [{
        idPMV: 'pmv-1',
        fechahora: '2026-12-21T09:00:00Z',
        alternancias: [{
          alternancia: '1',
          graficos: [
            {pictograma: '0', subpanel: 1},
            {pictograma: 'XDGT', subpanel: 3},
          ],
          textos: [{texto: 'ATENCIÓN', subpanel: 2}],
        }],
      }],
      'https://etraffic.dgt.es/estaticosEtraffic/Iconografia/pictogramas/',
    );

    expect(snapshot[0].image).toBe(
      'https://etraffic.dgt.es/estaticosEtraffic/Iconografia/pictogramas/XDGT.png',
    );
    expect(snapshot[0].details).toContain('ATENCIÓN');
  });

  it('omits a PMV image when no visible pictogram is present', () => {
    const snapshot = buildRoadTrafficSnapshot(
      [],
      [panel],
      [{
        idPMV: 'pmv-1',
        fechahora: '2026-12-21T09:00:00Z',
        alternancias: [{
          alternancia: '1',
          graficos: [{pictograma: '0', subpanel: 1}],
          textos: [{texto: 'ATENCIÓN', subpanel: 2}],
        }],
      }],
      'https://etraffic.dgt.es/estaticosEtraffic/Iconografia/pictogramas',
    );

    expect(snapshot[0].image).toBeUndefined();
  });
});
