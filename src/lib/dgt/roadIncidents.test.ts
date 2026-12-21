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
  it('includes all visible PMV pictograms and only its displayed texts', () => {
    const snapshot = buildRoadTrafficSnapshot(
      [],
      [panel],
      [{
        idPMV: 'pmv-1',
        fechahora: '2026-12-21T09:00:00Z',
        alternancias: [{
          alternancia: '1',
          graficos: [
            {pictograma: 'P31I', subpanel: 1},
            {pictograma: 'XDGT', subpanel: 3},
          ],
          textos: [{texto: 'ATENCIÓN', subpanel: 2}],
        }, {
          alternancia: '2',
          graficos: [{pictograma: 'S118', subpanel: 1}],
          textos: [{texto: '   DESVÍO   ', subpanel: 2}],
        }],
      }],
      'https://etraffic.dgt.es/estaticosEtraffic/Iconografia/pictogramas/',
    );

    expect(snapshot[0].title).toBe('PMV - CL-601 · PK 7.8');
    expect(snapshot[0].icons).toEqual(['P31I', 'XDGT', 'S118']);
    expect(snapshot[0].details).toBe('ATENCIÓN\nDESVÍO');
  });

  it('omits pictograms when none are visible', () => {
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

    expect(snapshot[0].icons).toBeUndefined();
  });
});
