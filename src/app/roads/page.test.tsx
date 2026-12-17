import {render, screen} from '@testing-library/react';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import PmvPage from './page';

const {
  getCamarasMock,
  getFilteredDataMock,
  getPMVDatosMock,
  getPMVsMock,
} = vi.hoisted(() => ({
  getCamarasMock: vi.fn(),
  getFilteredDataMock: vi.fn(),
  getPMVDatosMock: vi.fn(),
  getPMVsMock: vi.fn(),
}));

vi.mock(import('@/lib/dgt/etrafficApi'), async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getCamaras: getCamarasMock,
    getFilteredData: getFilteredDataMock,
    getPMVDatos: getPMVDatosMock,
    getPMVs: getPMVsMock,
  };
});

vi.mock('@/components/dgt/DgtPmv', () => ({
  default: ({panel}: {panel?: {idPMV: string | number}}) => (
    <div data-testid="dgt-pmv">{panel?.idPMV ?? 'no-data'}</div>
  ),
}));

vi.mock('@/components/WebcamImage', () => ({
  default: ({webcam}: {webcam: {name: string; url: string}}) => (
    <div data-testid="webcam">{webcam.name}|{webcam.url}</div>
  ),
}));

vi.mock('@/components/Section', () => ({
  default: ({children}: {children: React.ReactNode}) => <section>{children}</section>,
}));

describe('PmvPage', () => {
  beforeEach(() => {
    getCamarasMock.mockReset().mockResolvedValue({
      camaras: [],
      urlBase: 'https://etraffic.dgt.es/camarasEtraffic/',
    });
    getFilteredDataMock.mockReset().mockResolvedValue([]);
    getPMVDatosMock.mockReset().mockResolvedValue({pmvDatos: [], urlBase: ''});
    getPMVsMock.mockReset().mockResolvedValue([]);
  });

  it('loads records from all current frontend cache APIs', async () => {
    const element = await PmvPage();
    render(element);

    expect(getCamarasMock).toHaveBeenCalledWith();
    expect(getFilteredDataMock).toHaveBeenCalledWith();
    expect(getPMVDatosMock).toHaveBeenCalledWith();
    expect(getPMVsMock).toHaveBeenCalledWith();
  });

  it('renders local incidents, PMVs, and cameras from current API data', async () => {
    getFilteredDataMock.mockResolvedValue([
      {
        id: 'incident-1',
        situationId: 'situation-1',
        carretera: 'M-601',
        causa: 'Obras',
        subcausa: 'Obra',
        subtipoVialidad: 'Carril cortado',
        fechaInicio: '2026-12-17T08:00:00',
        pkIni: 20.1,
        pkFin: 20.3,
        provinciaIni: 'Madrid',
        municipioIni: 'Cercedilla',
        geometria: '{"type":"LineString","coordinates":[[-3.95,40.8],[-3.9,40.81]]}',
      },
      {
        id: 'excluded-incident',
        situationId: 'situation-2',
        carretera: 'N-999',
        causa: 'Obras',
        subcausa: 'Obra',
        subtipoVialidad: 'Carril cortado',
        fechaInicio: '2026-12-17T08:00:00',
        pkIni: 20,
        pkFin: null,
        provinciaIni: 'Madrid',
        municipioIni: 'Cercedilla',
        geometria: '{"type":"LineString","coordinates":[[-3.95,40.8],[-3.9,40.81]]}',
      },
      {
        id: 'outside-incident',
        situationId: 'situation-outside',
        carretera: 'M-601',
        causa: 'Meteorológicos',
        subcausa: 'Nevada',
        subtipoVialidad: 'Carretera cortada',
        fechaInicio: '2026-12-17T08:00:00',
        pkIni: 30,
        pkFin: 31,
        provinciaIni: 'Madrid',
        municipioIni: 'Cercedilla',
        geometria: '{"type":"LineString","coordinates":[[-3.95,41.1],[-3.9,41.11]]}',
      },
    ]);
    getCamarasMock.mockResolvedValue({
      camaras: [
        {
          idCamara: 'camera-1',
          carretera: 'M-607',
          pk: 18.5,
          coordX: -3.9,
          coordY: 40.8,
          sentido: '-',
        },
        {
          idCamara: 'camera-2',
          carretera: 'N-999',
          pk: 1,
          coordX: -3.7,
          coordY: 40.5,
          sentido: '-',
        },
        {
          idCamara: 'camera-outside',
          carretera: 'M-607',
          pk: 30,
          coordX: -3.9,
          coordY: 41.1,
          sentido: '-',
        },
      ],
      urlBase: 'https://etraffic.dgt.es/camarasEtraffic/',
    });
    getPMVsMock.mockResolvedValue([
      {
        idPMV: 'panel-1',
        carretera: 'CL-601',
        pk: 24,
        coordX: -3.9,
        coordY: 40.7,
        sentido: '-',
      },
      {
        idPMV: 'panel-outside',
        carretera: 'M-601',
        pk: 30,
        coordX: -3.9,
        coordY: 41.1,
        sentido: '-',
      },
    ]);
    getPMVDatosMock.mockResolvedValue({
      pmvDatos: [
        {idPMV: 123, fechahora: '2026-12-17T09:00:00Z', alternancias: []},
        {idPMV: 'panel-1', fechahora: '2026-12-17T09:00:00Z', alternancias: []},
      ],
      urlBase: 'https://etraffic.dgt.es/estaticosEtraffic/Iconografia/pictogramas',
    });

    render(await PmvPage());

    expect(screen.getByText('Obras - M-601')).toBeTruthy();
    expect(screen.getByText('Carril cortado')).toBeTruthy();
    expect(screen.queryByText('N-999')).toBeNull();
    expect(screen.queryByText('Meteorológicos - M-601')).toBeNull();
    expect(screen.queryByText('PMV - M-601 PK 30')).toBeNull();
    expect(screen.queryByText(/M-607 PK 30/)).toBeNull();
    expect(screen.getByText('PMV - CL-601 PK 24')).toBeTruthy();
    expect(screen.getByTestId('dgt-pmv').textContent).toBe('panel-1');
    expect(screen.getByTestId('webcam').textContent).toBe(
      'M-607|https://etraffic.dgt.es/camarasEtraffic/camera-1.jpg',
    );
  });
});
