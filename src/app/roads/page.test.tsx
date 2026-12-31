import {fireEvent, render, screen, within} from '@testing-library/react';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import PmvPage from './page';
import m601FogIncident from '@/lib/dgt/fixtures/etraffic/m601-fog.2026-12-19.json';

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


vi.mock('@/components/AutoRefresh', () => ({default: () => null}));

vi.mock('@/components/dgt/DgtPmv', () => ({
  default: ({panel}: {panel?: {idPMV: string | number}}) => (
    <div data-testid="dgt-pmv">{panel?.idPMV ?? 'no-data'}</div>
  ),
}));

vi.mock('@/components/WebcamImage', () => ({
  default: ({webcam, onAvailabilityChange}: {
    webcam: {name: string; url: string};
    onAvailabilityChange?: (available: boolean, reason?: string) => void;
  }) => (
    <div data-testid="webcam">
      {webcam.name}|{webcam.url}
      <button type="button" onClick={() => onAvailabilityChange?.(false, 'La fuente devolvió HTTP 503.')}>Reportar cámara no disponible</button>
    </div>
  ),
}));

vi.mock('next/image', () => ({
  default: ({src}: {src: string}) => <span data-testid="dgt-subtype-icon" data-src={src}/>,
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
        {
          idPMV: 'panel-1',
          fechahora: '2026-12-17T09:00:00Z',
          alternancias: [{alternancia: '1', graficos: [], textos: [{texto: 'NIEVE', subpanel: 2}]}],
        },
      ],
      urlBase: 'https://etraffic.dgt.es/estaticosEtraffic/Iconografia/pictogramas',
    });

    render(await PmvPage());

    const incidentHeading = screen.getByRole('heading', {name: 'Obras - M-601 PK 20.1–20.3'});
    const panelHeading = screen.getByRole('heading', {name: 'PMV - CL-601 PK 24'});
    const cameraHeading = screen.getByRole('heading', {name: 'Cámara - M-607 PK 18.5'});

    expect(incidentHeading.querySelector('[data-testid="dgt-subtype-icon"]')).not.toBeNull();
    expect(panelHeading.firstElementChild?.textContent).toBe('📟');
    expect(cameraHeading.firstElementChild?.textContent).toBe('📹');
    expect(within(incidentHeading).getByRole('link').getAttribute('href')).toBe(
      'https://www.google.com/maps/search/?api=1&query=40.81%2C-3.9',
    );
    expect(within(panelHeading).getByRole('link').getAttribute('href')).toBe(
      'https://www.google.com/maps/search/?api=1&query=40.7%2C-3.9',
    );
    expect(within(cameraHeading).getByRole('link').getAttribute('href')).toBe(
      'https://www.google.com/maps/search/?api=1&query=40.8%2C-3.9',
    );
    expect(screen.getByText('Carril cortado')).toBeTruthy();
    expect(screen.queryByText('N-999')).toBeNull();
    expect(screen.queryByText('Meteorológicos - M-601')).toBeNull();
    expect(screen.queryByText('PMV - M-601 PK 30')).toBeNull();
    expect(screen.queryByText(/M-607 PK 30/)).toBeNull();
    expect(screen.getByTestId('dgt-pmv').textContent).toBe('panel-1');
    expect(screen.getByTestId('webcam').textContent).toContain(
      'M-607|https://etraffic.dgt.es/camarasEtraffic/camera-1.jpg',
    );
  });

  it('links each camera image to the enlarged view', async () => {
    getCamarasMock.mockResolvedValue({
      camaras: [{idCamara: '1016', carretera: 'M-607', pk: 50.4, coordX: -3.9, coordY: 40.8, sentido: '-'}],
      urlBase: 'https://etraffic.dgt.es/camarasEtraffic/',
    });

    render(await PmvPage());

    expect(screen.getByRole('link', {name: 'Ampliar cámara M-607 PK 50.4'}).getAttribute('href'))
      .toBe('/roads/carousel?camera=1016');
  });

  it('summarizes empty panels without hiding cameras behind a freshness check', async () => {
    const position = {coordX: -3.9, coordY: 40.8, sentido: '-'};
    getCamarasMock.mockResolvedValue({
      camaras: [{idCamara: 'camera-down', carretera: 'M-601', pk: 12.7, ...position}],
      urlBase: 'https://etraffic.dgt.es/camarasEtraffic/',
    });
    getPMVsMock.mockResolvedValue([
      {idPMV: 1, carretera: 'M-601', pk: 10.8, ...position},
      {idPMV: 2, carretera: 'M-614', pk: 1.25, ...position},
    ]);
    getPMVDatosMock.mockResolvedValue({
      pmvDatos: [{
        idPMV: 2,
        fechahora: '',
        alternancias: [{
          alternancia: '1',
          graficos: [{pictograma: '0', subpanel: 1}],
          textos: [{texto: 'XXXXXXXXXXXX', subpanel: 2}],
        }],
      }],
      urlBase: '',
    });

    render(await PmvPage());

    const summary = screen.getByText('2 paneles sin mensaje');
    const group = summary.closest('details')!;
    expect(group.open).toBe(false);
    const unavailableItems = within(group).getAllByRole('listitem', {hidden: true});
    expect(unavailableItems.map((item) => item.querySelector('a')?.textContent))
      .toEqual(['PMV - M-601 PK 10.8', 'PMV - M-614 PK 1.25']);
    expect(unavailableItems.map((item) => item.querySelector('p')?.textContent))
      .toEqual([
        'Motivo: El panel no tiene un mensaje activo.',
        'Motivo: El panel no tiene un mensaje activo.',
      ]);
    expect(screen.queryByTestId('dgt-pmv')).toBeNull();
    expect(screen.getByTestId('webcam')).toBeTruthy();
  });

  it('adds unavailable road cameras to the shared folded list with their location and reason', async () => {
    getCamarasMock.mockResolvedValue({
      camaras: [{idCamara: 'camera-down', carretera: 'M-601', pk: 12.7, coordX: -3.9, coordY: 40.8, sentido: '-'}],
      urlBase: 'https://etraffic.dgt.es/camarasEtraffic/',
    });

    const {container} = render(await PmvPage());
    const cameraCard = container.querySelector('div.bg-gray-800') as HTMLDivElement;
    fireEvent.click(screen.getByText('Reportar cámara no disponible'));

    expect(cameraCard.hidden).toBe(true);
    expect(screen.getByText('1 cámara no disponible')).toBeTruthy();
    fireEvent.click(screen.getByText('1 cámara no disponible'));
    expect(screen.getByRole('link', {name: 'Cámara - M-601 PK 12.7'})).toBeTruthy();
    expect(screen.getByText('Motivo: La fuente devolvió HTTP 503.')).toBeTruthy();
  });

  it('says when there are no incidents', async () => {
    render(await PmvPage());

    expect(screen.getByText('Sin incidencias.')).toBeTruthy();
    expect(screen.getByText(/^Consulta realizada a las/)).toBeTruthy();
  });

  it('keeps the other sections when some DGT requests fail', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    getFilteredDataMock.mockRejectedValue(new Error('timeout'));
    getPMVDatosMock.mockRejectedValue(new Error('timeout'));
    getCamarasMock.mockResolvedValue({
      camaras: [{idCamara: 'ok', carretera: 'M-601', pk: 1, coordX: -3.9, coordY: 40.8, sentido: '-'}],
      urlBase: 'https://etraffic.dgt.es/camarasEtraffic/',
    });

    render(await PmvPage());

    expect(screen.getByText('No se han podido cargar las incidencias.')).toBeTruthy();
    expect(screen.queryByText('Sin incidencias.')).toBeNull();
    expect(screen.getByText('No se han podido cargar los paneles.')).toBeTruthy();
    expect(screen.queryByText(/sin mensaje/)).toBeNull();
    expect(screen.getByTestId('webcam')).toBeTruthy();
  });

  it('renders the DGT M-601 fog incident from its feed fixture', async () => {
    getFilteredDataMock.mockResolvedValue([m601FogIncident]);

    render(await PmvPage());

    const incidentHeading = screen.getByRole('heading', {name: 'Meteorológicos - M-601 PK 20'});

    expect(incidentHeading.querySelector('[data-testid="dgt-subtype-icon"]')).not.toBeNull();
    expect(screen.getByText('Niebla')).toBeTruthy();
    expect(screen.getByText('Visibilidad reducida')).toBeTruthy();
    expect(screen.getByText('Sentido: Ambos sentidos')).toBeTruthy();
    expect(screen.getByTestId('dgt-subtype-icon').getAttribute('data-src')).toBe(
      'https://etraffic.dgt.es/estaticosEtraffic/Iconografia/iconografiaSubtipoVialidad/visibilidadReducida.png?inline',
    );
    expect(screen.queryByText('Cercedilla, Madrid')).toBeNull();
    expect(screen.queryByText('2026-12-19T11:23:47')).toBeNull();
  });
});
