import {render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import Home from './page';

vi.mock('@/config/imagePipelineConfig', () => ({
  default: [{
    name: 'Test Place',
    webcams: [{
      name: 'Test camera',
      providerName: 'DGT',
      providerImage: 'Test image',
      url: 'https://example.test/camera.jpg',
    }, {
      name: 'Unavailable camera',
      providerName: 'DGT',
      providerImage: 'Test image',
      url: 'https://example.test/unavailable-camera.jpg',
      unavailableReason: 'La cámara está fuera de servicio.',
    }],
    infoNieve: 26,
    socialNetwork: {twitter: 'testAccount'},
    publicTransport: [
      {id: 'bus-stop', type: 'bus', direction: 'up'},
      {id: 'train-stop', type: 'train', direction: 'both'},
    ],
    weather: [{type: 'Aemet', value: 'test-location'}],
  }],
}));

// Async server component with its own test.
vi.mock('@/components/PlaceWebcams', () => ({
  default: () => null,
  PlaceWebcamsFallback: () => null,
  getUnavailableWebcams: (place: {webcams: {name: string; unavailableReason?: string}[]}) => (
    place.webcams.flatMap((webcam) => webcam.unavailableReason ? [{id: webcam.name, card: <div>{webcam.name}</div>}] : [])
  ),
}));

vi.mock('@/components/WebcamCard', () => ({
  default: () => null,
}));

vi.mock('@/components/InfonieveWidget', () => ({
  default: () => <div>Snow widget</div>,
}));

vi.mock('@/components/AemetWidget', () => ({
  default: () => <div>Weather widget</div>,
}));

vi.mock('@/components/crtm/StopTimes', () => ({
  default: ({stopId}: {stopId: string}) => <div>{stopId}</div>,
}));

describe('PlacePage', () => {
  it('renders representative icons for the place card types', async () => {
    render(await Home({params: Promise.resolve({placeName: 'Test Place'})}));

    expect(screen.getByRole('status').textContent).toBe('1 de 2 cámaras activas · 2 de 2 tarjetas de transporte activas');
    const unavailableGroup = screen.getByText('Recursos no disponibles').closest('details')!;
    expect(unavailableGroup.parentElement?.lastElementChild).toBe(unavailableGroup);

    const expectedIcons = [
      ['Estación de esquí', '⛷️'],
      ['Redes Sociales', '💬'],
      ['Aemet', '🌦️'],
      ['Autobús · Subida · Parada bus-stop', '🚌'],
      ['Tren · Ambos sentidos · Parada train-stop', '🚆'],
    ];

    expectedIcons.forEach(([title, icon]) => {
      const heading = screen.getByRole('heading', {name: title});
      const iconElement = heading.firstElementChild;

      expect(iconElement?.getAttribute('aria-hidden')).toBe('true');
      expect(iconElement?.textContent).toBe(icon);
    });
  });
});
