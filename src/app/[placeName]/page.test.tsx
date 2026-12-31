import {render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import Home from './page';

vi.mock('@/config/placesConfig', () => ({
  default: [{
    name: 'Test Place',
    webcams: [{
      name: 'Test camera',
      providerName: 'DGT',
      providerImage: 'Test image',
      refreshInterval: 5,
      delayTime: 10,
      url: 'https://example.test/camera.jpg',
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
