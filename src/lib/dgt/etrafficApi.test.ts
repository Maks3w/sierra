import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {afterEach, describe, expect, it, vi} from 'vitest';
import outsideAreaIncidents from '@/lib/dgt/fixtures/etraffic/incidents-outside-area.2026-12-19.json';
import {
  decodeEtrafficResponse,
  filterEquipmentByBounds,
  filterSituationsByBounds,
  getCamaras,
  getCampanyas,
  getFilteredData,
  getLeyendaCache,
  getPMVDatos,
  getPMVs,
} from './etrafficApi';

const payloadFixture = (name: string, extension: 'original.b64' | 'decrypted.json') => (
  readFileSync(join(
    process.cwd(),
    'src',
    'lib',
    'dgt',
    'fixtures',
    'etraffic',
    `${name}.${extension}`,
  ), 'utf8')
);

const mockApiResponse = (name: string) => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(payloadFixture(name, 'original.b64')));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

const encodeEtrafficResponse = (payload: unknown): string => {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte ^ 0x66)).join('');
  return btoa(binary);
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('etrafficWEB cache APIs', () => {
  it.each([
    'getFilteredData',
    'getPMVs',
    'getCamaras',
    'getPMVDatos',
    'getLeyendaCache',
    'getCampanyas',
  ])('stores matching original and decrypted %s payloads', (name) => {
    expect(decodeEtrafficResponse(payloadFixture(name, 'original.b64'))).toEqual(
      JSON.parse(payloadFixture(name, 'decrypted.json')),
    );
  });

  it('posts the frontend filters and returns decoded traffic situations', async () => {
    const fetchMock = mockApiResponse('getFilteredData');
    const records = await getFilteredData();

    expect(records).toHaveLength(1328);
    expect(records[0]).toMatchObject({
      id: '18811074',
      carretera: 'N-400',
      causa: 'Obras',
      fuente: 'DGT',
      subtipoVialidad: 'Estrechamiento',
    });
    const recordsInBounds = filterSituationsByBounds(records, {
      north: 40.9,
      east: -3.7,
      south: 40.7,
      west: -4.1,
    });
    expect(Array.isArray(recordsInBounds)).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://etraffic.dgt.es/etrafficWEB/api/cache/getFilteredData',
      expect.objectContaining({
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          filtrosVia: [],
          filtrosCausa: [],
        }),
      }),
    );
  });

  it('accepts new causes and records with absent optional fields', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(encodeEtrafficResponse({
      situationsRecords: [{
        id: 'future-incident',
        situationId: 'future-situation',
        carretera: 'M-601',
        causa: 'Nueva categoría DGT',
        geometria: '{"type":"Point","coordinates":[-4,40.8]}',
      }],
    })));
    vi.stubGlobal('fetch', fetchMock);

    await expect(getFilteredData()).resolves.toMatchObject([
      {
        id: 'future-incident',
        causa: 'Nueva categoría DGT',
      },
    ]);
  });

  it('accepts representative incidents downloaded outside the local area', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(encodeEtrafficResponse({
      situationsRecords: outsideAreaIncidents,
    })));
    vi.stubGlobal('fetch', fetchMock);

    const records = await getFilteredData();

    expect(records.map(({causa}) => causa)).toEqual([
      'Accidente',
      'Meteorológicos',
      'Obras',
      'Otras incidencias',
    ]);
    expect(records.every(({pkFin}) => pkFin === null)).toBe(true);
    expect(filterSituationsByBounds(records, {
      north: 40.9,
      east: -3.7,
      south: 40.7,
      west: -4.1,
    })).toEqual([]);
  });

  it('returns decoded cameras and their image base URL', async () => {
    const fetchMock = mockApiResponse('getCamaras');
    const response = await getCamaras();

    expect(response.camaras).toHaveLength(1983);
    expect(response.urlBase).toBe('https://etraffic.dgt.es/camarasEtraffic/');
    expect(response.camaras[0]).toMatchObject({
      idCamara: '176130',
      carretera: 'A-62',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://etraffic.dgt.es/etrafficWEB/api/cache/getCamaras',
      expect.objectContaining({method: 'POST'}),
    );
    expect(fetchMock.mock.calls[0][1]).not.toHaveProperty('body');
  });

  it('returns decoded PMV locations', async () => {
    const fetchMock = mockApiResponse('getPMVs');
    const panels = await getPMVs();

    expect(panels).toHaveLength(2543);
    expect(panels[0]).toMatchObject({
      idPMV: '167938',
      carretera: 'A-54',
      coordX: -7.5005,
      coordY: 42.96447,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://etraffic.dgt.es/etrafficWEB/api/cache/getPMVs',
      expect.objectContaining({method: 'POST'}),
    );
  });

  it('returns decoded PMV alternations and pictogram base URL', async () => {
    const fetchMock = mockApiResponse('getPMVDatos');
    const response = await getPMVDatos();
    const panel = response.pmvDatos.find((item) => item.idPMV === 61441);

    expect(response.pmvDatos).toHaveLength(2506);
    expect(response.urlBase).toBe(
      'https://etraffic.dgt.es/estaticosEtraffic/Iconografia/pictogramas',
    );
    expect(panel?.alternancias[0]).toMatchObject({
      alternancia: '1',
      textos: [{texto: expect.stringContaining('CAMPAÑA')}],
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://etraffic.dgt.es/etrafficWEB/api/cache/getPMVDatos',
      expect.objectContaining({method: 'POST'}),
    );
  });

  it('returns decoded legend and map configuration', async () => {
    const fetchMock = mockApiResponse('getLeyendaCache');
    const response = await getLeyendaCache();

    expect(response.leyenda.Causas.Obras).toContain('Obra');
    expect(response.configuracion).toHaveProperty('mapas');
    expect(fetchMock).toHaveBeenCalledWith(
      'https://etraffic.dgt.es/etrafficWEB/api/cache/getLeyendaCache',
      expect.objectContaining({method: 'POST'}),
    );
  });

  it('returns decoded campaigns', async () => {
    const fetchMock = mockApiResponse('getCampanyas');
    const campaigns = await getCampanyas();

    expect(campaigns).toHaveLength(3);
    expect(campaigns[0]).toMatchObject({
      id: 'Incendios',
      filtrosSubcausa: ['Incendio'],
    });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://etraffic.dgt.es/etrafficWEB/api/cache/getCampanyas',
      expect.objectContaining({method: 'POST'}),
    );
  });

  it('throws an explicit error for failed API responses', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response('upstream failure', {status: 503}),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(getPMVs()).rejects.toThrow(
      'DGT API request failed (503): upstream failure',
    );
  });

  it('filters equipment points and intersecting incident geometries by bounds', () => {
    const bounds = {north: 40.9, east: -3.7, south: 40.7, west: -4.1};
    const situations = [
      {
        id: 'crossing',
        situationId: 'crossing',
        carretera: 'M-601',
        causa: 'Obras',
        subcausa: 'Obra',
        subtipoVialidad: 'Carril cortado',
        sentido: 'both',
        fechaInicio: '',
        pkIni: 1,
        pkFin: 2,
        provinciaIni: null,
        municipioIni: null,
        geometria: '{"type":"LineString","coordinates":[[-4.2,40.8],[-3.6,40.8]]}',
      },
      {
        id: 'outside',
        situationId: 'outside',
        carretera: 'M-601',
        causa: 'Obras',
        subcausa: 'Obra',
        subtipoVialidad: 'Carril cortado',
        sentido: 'both',
        fechaInicio: '',
        pkIni: 1,
        pkFin: 2,
        provinciaIni: null,
        municipioIni: null,
        geometria: '{"type":"LineString","coordinates":[[-3.9,41.0],[-3.8,41.1]]}',
      },
    ];
    const equipment = [
      {idPMV: 'inside', carretera: 'M-601', pk: 1, coordX: -3.9, coordY: 40.8, sentido: '-'},
      {idPMV: 'boundary', carretera: 'M-601', pk: 2, coordX: -4.1, coordY: 40.9, sentido: '-'},
      {idPMV: 'outside', carretera: 'M-601', pk: 3, coordX: -4.2, coordY: 40.8, sentido: '-'},
    ];

    expect(filterSituationsByBounds(situations, bounds).map(({id}) => id)).toEqual(['crossing']);
    expect(filterEquipmentByBounds(equipment, bounds).map(({idPMV}) => idPMV)).toEqual([
      'inside',
      'boundary',
    ]);
  });
});
