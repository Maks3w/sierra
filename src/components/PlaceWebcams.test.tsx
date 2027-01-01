import {fireEvent, render, screen, within} from '@testing-library/react';
import {expect, it, vi} from 'vitest';
import PlaceWebcams, {getUnavailableWebcams, PlaceWebcamsFallback} from './PlaceWebcams';
import UnavailableItems from './UnavailableItems';
import {UnavailableResourcesProvider} from './UnavailableResources';
import type {Place, Webcam} from '@/types/Places';

const {getCameraFreshnessMock} = vi.hoisted(() => ({getCameraFreshnessMock: vi.fn()}));

vi.mock('@/lib/webcams/cameraTimestamp', () => ({
  getCameraFreshness: getCameraFreshnessMock.mockImplementation(async (url: string) => ({
    ageMinutes: 3,
    capturedAt: Date.parse('2026-12-31T12:00:00.000Z'),
    hideAfterMinutes: 60,
    captureSource: 'ocr',
    ocrTime: null,
    outOfService: url.endsWith('/1018.jpg'),
  })),
}));

vi.mock('@/components/WebcamImage', () => ({
  default: ({webcam}: {webcam: Webcam}) => <div role="img" aria-label={webcam.name}/>,
}));

const cameraIds: Record<string, string> = {
  first: '1016',
  down: '1017',
  offline: '1018',
  last: '1019',
};

const webcam = (name: string, file: string): Webcam => ({
  name,
  providerName: 'DGT',
  providerImage: name,
  url: `https://etraffic.dgt.es/camarasEtraffic/${cameraIds[file]}.jpg`,
});

const place: Place = {
  name: 'Test Place',
  webcams: [
    webcam('First', 'first'),
    {...webcam('Broken', 'down'), unavailableReason: 'La cámara está fuera de servicio.'},
    webcam('Offline', 'offline'),
    webcam('Last', 'last'),
  ],
  socialNetwork: {},
  publicTransport: [],
  weather: [],
};

it('renders configured cameras without waiting for freshness checks', async () => {
  render(
    <UnavailableResourcesProvider>
      <UnavailableItems cameras={getUnavailableWebcams(place)}/>
      {await PlaceWebcams({place})}
    </UnavailableResourcesProvider>,
  );

  expect(getCameraFreshnessMock).not.toHaveBeenCalled();
  expect(screen.getByText('Recursos no disponibles')).toBeTruthy();
  expect(screen.getByRole('heading', {name: 'First'})).toBeTruthy();
  expect(screen.getByRole('heading', {name: 'Offline'})).toBeTruthy();
  expect(screen.getByRole('heading', {name: 'First'}).firstElementChild?.textContent).toBe('📹');
  expect(screen.getByRole('link', {name: 'Ampliar cámara Last'}).getAttribute('href'))
    .toBe('/carousel?place=Test Place&index=3');
  const unavailable = screen.getByText('Recursos no disponibles').closest('details')!;
  expect(unavailable.open).toBe(false);
  fireEvent.click(screen.getByText('Recursos no disponibles'));
  expect(within(unavailable).getByRole('link', {name: 'Ampliar cámara Broken'})).toBeTruthy();
  expect(within(unavailable).queryByText(/Motivo:/)).toBeNull();
});

it('does not show camera cards while availability is being checked', () => {
  render(<PlaceWebcamsFallback/>);

  expect(screen.queryByRole('img', {name: 'First'})).toBeNull();
  expect(screen.queryByRole('img', {name: 'Offline'})).toBeNull();
  expect(screen.queryByText('Recursos no disponibles')).toBeNull();
});
