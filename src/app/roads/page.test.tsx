import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import PmvPage from './page';

const { getElementosMock } = vi.hoisted(() => ({
  getElementosMock: vi.fn(),
}));

vi.mock('@/lib/dgt/infocarApi', () => ({
  getElementos: getElementosMock,
}));

vi.mock('next/image', () => ({
  default: ({ src, alt, width, height }: {
    src: string;
    alt: string;
    width: number;
    height: number;
  }) => <img src={src} alt={alt} width={width} height={height} />,
}));

vi.mock('@/components/dgt/DgtPmv', () => ({
  default: ({ panelId }: { panelId: string }) => (
    <div data-testid="dgt-pmv">{panelId}</div>
  ),
}));

vi.mock('@/components/dgt/SensorMeteorologicoComponent', () => ({
  SensorMeteorologicoComponent: ({ codEle }: { codEle: string }) => (
    <div data-testid="weather-sensor">{codEle}</div>
  ),
}));

vi.mock('@/components/WebcamImage', () => ({
  default: ({ webcam }: { webcam: { name: string; url: string } }) => (
    <div data-testid="webcam">{webcam.name}|{webcam.url}</div>
  ),
}));

vi.mock('@/components/Section', () => ({
  default: ({ children }: { children: React.ReactNode }) => (
    <section>{children}</section>
  ),
}));

describe('PmvPage', () => {
  beforeEach(() => {
    getElementosMock.mockReset();
  });

  it('loads elements with the roads search bounds', async () => {
    getElementosMock.mockResolvedValue([]);

    const element = await PmvPage();
    render(element);

    expect(getElementosMock).toHaveBeenCalledWith({
      latNS: 40.9,
      longNS: -3.7,
      latSW: 40.7,
      longSW: -4.1,
    });
  });

  it('renders incidents and panel components for supported roads', async () => {
    getElementosMock.mockResolvedValue([
      {
        tipo: 'Incidencia',
        codEle: 'incident-1',
        alias: 'Roadwork',
        carretera: 'M-601',
        icono: 'obras.gif',
        suceso: 'Road works',
        descripcion: '<strong>Lane closed</strong>',
      },
      {
        tipo: 'Panel_CMS',
        codEle: 'panel-1',
        alias: 'Navacerrada panel',
        carretera: 'CL-601',
      },
      {
        tipo: 'Incidencia',
        codEle: 'excluded-incident',
        alias: 'Excluded',
        carretera: 'N-999',
        descripcion: 'Should not appear',
      },
    ]);

    const element = await PmvPage();
    render(element);

    expect(screen.getByText('Lane closed').tagName).toBe('STRONG');
    expect(screen.getByAltText('Road works').getAttribute('src')).toBe(
      'https://infocar.dgt.es/etraffic/img/iconosIncitar/obras.gif',
    );
    expect(screen.getByText('Incidencia - Roadwork')).toBeTruthy();
    expect(screen.getByText('Panel_CMS - Navacerrada panel')).toBeTruthy();
    expect(screen.getByTestId('dgt-pmv').textContent).toBe('panel-1');
    expect(screen.queryByText('Excluded')).toBeNull();
  });

  it('renders sensors and webcams from matching road elements', async () => {
    getElementosMock.mockResolvedValue([
      {
        tipo: 'SensorMeteorologico',
        codEle: 'sensor-1',
        alias: 'Weather station',
        carretera: 'A-6',
      },
      {
        tipo: 'Camara',
        codEle: 'camera-1',
        alias: 'M-607 camera',
        carretera: 'M-607',
      },
      {
        tipo: 'Camara',
        codEle: 'camera-2',
        alias: 'Other road camera',
        carretera: 'N-999',
      },
    ]);

    const element = await PmvPage();
    render(element);

    expect(screen.getByText('SensorMeteorologico - Weather station')).toBeTruthy();
    expect(screen.getByTestId('weather-sensor').textContent).toBe('sensor-1');
    expect(screen.getByText('Camara - M-607 camera')).toBeTruthy();
    expect(screen.getByTestId('webcam').textContent).toBe(
      'M-607 camera|https://infocar.dgt.es/etraffic/data/camaras/camera-1.jpg',
    );
    expect(screen.queryByText('Camara - Other road camera')).toBeNull();
  });
});
