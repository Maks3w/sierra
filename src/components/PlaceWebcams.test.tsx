import {render, screen} from '@testing-library/react';
import {expect, it, vi} from 'vitest';
import PlaceWebcams from './PlaceWebcams';
import type {Place, Webcam} from '@/types/Places';

vi.mock('@/lib/webcams/availability', () => ({
  splitByAvailability: async (items: unknown[], getUrl: (item: unknown) => string) => ({
    available: items.filter((item) => !getUrl(item).includes('down')),
    unavailable: items.filter((item) => getUrl(item).includes('down')),
  }),
}));

vi.mock('@/components/WebcamImage', () => ({default: () => null}));

const webcam = (name: string, file: string): Webcam => ({
  name,
  providerName: 'DGT',
  providerImage: name,
  refreshInterval: 5,
  delayTime: 10,
  url: `https://example.test/${file}.jpg`,
});

const place: Place = {
  name: 'Test Place',
  webcams: [webcam('First', 'first'), webcam('Broken', 'down'), webcam('Last', 'last')],
  socialNetwork: {},
  publicTransport: [],
  weather: [],
};

it('groups unavailable cameras and keeps the carousel position of the others', async () => {
  render(await PlaceWebcams({place}));

  expect(screen.getByText('1 cámara no disponible')).toBeTruthy();
  expect(screen.queryByRole('heading', {name: 'Broken'})).toBeNull();
  expect(screen.getByRole('heading', {name: 'First'}).firstElementChild?.textContent).toBe('📹');
  expect(screen.getByRole('heading', {name: 'Last'}).closest('a')?.getAttribute('href'))
    .toBe('/carousel?place=Test Place&index=2');
});
