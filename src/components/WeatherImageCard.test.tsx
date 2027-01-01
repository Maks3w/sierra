import {createElement, type ImgHTMLAttributes} from 'react';
import {fireEvent, render, screen, within} from '@testing-library/react';
import {beforeEach, expect, it, vi} from 'vitest';
import WeatherImageCard, {WeatherImageCardFallback} from './WeatherImageCard';
import UnavailableItems from './UnavailableItems';
import {UnavailableResourcesProvider} from './UnavailableResources';
import {getWeatherImageFreshness} from '@/lib/weather/weatherFreshness';
import type {Weather} from '@/types/Places';

vi.mock('next/image', () => ({
  default: ({unoptimized: _unoptimized, ...props}: ImgHTMLAttributes<HTMLImageElement> & {unoptimized?: boolean}) => (
    createElement('img', props)
  ),
}));

vi.mock('@/lib/weather/weatherFreshness', () => ({
  getWeatherImageFreshness: vi.fn(),
}));

const weather: Weather = {
  type: 'Temperatura',
  value: 'https://meteocercedilla.com/estacion/heatchillcomp.png',
  imageResourceId: 'meteocercedilla.weather-temperature',
};

beforeEach(() => {
  vi.clearAllMocks();
});

it('keeps a Cotos image visible and reports a warning after grace through twelve hours', async () => {
  vi.mocked(getWeatherImageFreshness).mockResolvedValue({
    status: 'warning',
    ageMinutes: 120,
    capturedAt: 1_798_742_400_000 - 120 * 60_000,
    captureSource: 'ocr',
    classification: 'assessed',
    uncertaintyReason: null,
    ocrReading: '31/12/2026 15:00:00',
    ocrTime: null,
    checkedAt: 1_798_742_400_000,
    refreshIntervalMinutes: 5,
    providerDelayMinutes: 0,
    refreshGraceMinutes: 60,
    freshUntilMinutes: 119,
    hideAfterMinutes: 721,
  });

  render(await WeatherImageCard({weather, placeName: 'Cotos'}));

  const image = screen.getByRole('img', {name: 'Temperatura'});
  expect(image.getAttribute('src')).toContain(encodeURIComponent(`${weather.value}?t=1798742400000`));
  expect(screen.getByText('Antigua')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', {name: /Antigua/}));
  expect(screen.getByText('Hace 120 min')).toBeTruthy();
});

it('keeps a frozen image visible but marks it stale', async () => {
  vi.mocked(getWeatherImageFreshness).mockResolvedValue({
    status: 'frozen',
    ageMinutes: 121,
    capturedAt: 1_798_742_400_000 - 121 * 60_000,
    captureSource: 'ocr',
    classification: 'assessed',
    uncertaintyReason: null,
    ocrReading: '31/12/2026 14:59:00',
    ocrTime: null,
    checkedAt: 1_798_742_400_000,
    refreshIntervalMinutes: 5,
    providerDelayMinutes: 0,
    refreshGraceMinutes: 60,
    freshUntilMinutes: 119,
    hideAfterMinutes: 120,
  });

  render(await WeatherImageCard({weather, placeName: 'Navacerrada'}));

  expect(screen.getByRole('img', {name: 'Temperatura'})).toBeTruthy();
  expect(screen.getByRole('button', {name: /Antigua/})).toBeTruthy();
  fireEvent.click(screen.getByRole('button', {name: /Antigua/}));
  expect(screen.getByText('Hace 121 min')).toBeTruthy();
});

it('adds a weather report that has exceeded its grace period to the unavailable section', async () => {
  vi.mocked(getWeatherImageFreshness).mockResolvedValue({
    status: 'warning',
    ageMinutes: 120,
    capturedAt: 1_798_742_400_000 - 120 * 60_000,
    captureSource: 'ocr',
    classification: 'assessed',
    uncertaintyReason: null,
    ocrReading: '31/12/2026 15:00:00',
    ocrTime: null,
    checkedAt: 1_798_742_400_000,
    refreshIntervalMinutes: 5,
    providerDelayMinutes: 0,
    refreshGraceMinutes: 60,
    freshUntilMinutes: 64,
    hideAfterMinutes: 721,
  });

  const card = await WeatherImageCard({weather, placeName: 'Cotos'});
  render(
    <UnavailableResourcesProvider>
      <UnavailableItems/>
      {card}
    </UnavailableResourcesProvider>,
  );

  const unavailableSummary = await screen.findByText('Recursos no disponibles');
  const unavailableGroup = unavailableSummary.closest('details')!;
  expect(within(unavailableGroup).getByRole('img', {name: 'Temperatura'})).toBeTruthy();
});

it('keeps the image visible when its age cannot be determined', async () => {
  vi.mocked(getWeatherImageFreshness).mockResolvedValue({
    status: 'unknown',
    ageMinutes: null,
    capturedAt: null,
    captureSource: null,
    classification: 'assessed',
    uncertaintyReason: null,
    ocrReading: null,
    ocrTime: null,
    checkedAt: 1_798_742_400_000,
    refreshIntervalMinutes: 5,
    providerDelayMinutes: 0,
    refreshGraceMinutes: 60,
    freshUntilMinutes: 119,
    hideAfterMinutes: 721,
  });

  const card = await WeatherImageCard({weather, placeName: 'Cotos'});
  render(
    <UnavailableResourcesProvider>
      <UnavailableItems/>
      {card}
    </UnavailableResourcesProvider>,
  );

  expect(screen.getByRole('img', {name: 'Temperatura'})).toBeTruthy();
  expect(screen.queryByText(/recurso no disponible/)).toBeNull();
  fireEvent.click(screen.getByRole('button', {name: /Sin verificar/}));
  expect(screen.getAllByText('No disponible')).toHaveLength(2);
  expect(screen.getByText('Último intento')).toBeTruthy();
  expect(screen.getByText('Fecha de captura sin verificar')).toBeTruthy();
});

it('shows uncertain weather OCR without marking the image fresh or frozen', async () => {
  vi.mocked(getWeatherImageFreshness).mockResolvedValue({
    status: 'unknown',
    ageMinutes: null,
    capturedAt: Date.parse('2020-12-31T15:20:00.000Z'),
    captureSource: 'ocr',
    classification: 'uncertain',
    uncertaintyReason: 'single-component',
    ocrReading: '31/12/2020 16:20:00',
    ocrTime: null,
    checkedAt: 1_798_742_400_000,
    refreshIntervalMinutes: 5,
    providerDelayMinutes: 0,
    refreshGraceMinutes: 60,
    freshUntilMinutes: 119,
    hideAfterMinutes: 120,
  });
  const card = await WeatherImageCard({weather, placeName: 'Navacerrada'});
  const {container} = render(
    <UnavailableResourcesProvider>
      <UnavailableItems/>
      {card}
    </UnavailableResourcesProvider>,
  );

  expect(screen.getByRole('img', {name: 'Temperatura'})).toBeTruthy();
  expect(screen.getByRole('button', {
    name: 'Pos. antigua. Posiblemente desactualizada. Consultar detalles.',
  })).toBeTruthy();
  expect((container.querySelector('div.bg-gray-800') as HTMLDivElement).hidden).toBe(false);
  fireEvent.click(screen.getByRole('button', {name: /Pos\. antigua/}));
  expect(screen.getByText('31/12/2020 16:20:00 (OCR)')).toBeTruthy();
  expect(screen.getByText('Antigüedad no verificada')).toBeTruthy();
  expect(screen.queryByText(/recurso no disponible/)).toBeNull();
});

it('shows weather imagery with a verification indicator while OCR is pending', () => {
  render(<WeatherImageCardFallback weather={weather}/>);

  expect(screen.getByRole('img', {name: 'Temperatura'})).toBeTruthy();
  expect(screen.getByText('Verificando…')).toBeTruthy();
});

it('shows the refresh grace period resolved from the image configuration', async () => {
  vi.mocked(getWeatherImageFreshness).mockResolvedValue({
    status: 'fresh',
    ageMinutes: 74,
    capturedAt: 1_798_742_400_000 - 74 * 60_000,
    captureSource: 'ocr',
    classification: 'assessed',
    uncertaintyReason: null,
    ocrReading: '31/12/2026 15:46:00',
    ocrTime: null,
    checkedAt: 1_798_742_400_000,
    refreshIntervalMinutes: 5,
    providerDelayMinutes: 0,
    refreshGraceMinutes: 60,
    freshUntilMinutes: 119,
    hideAfterMinutes: 120,
  });

  render(await WeatherImageCard({weather, placeName: 'Navacerrada'}));

  expect(vi.mocked(getWeatherImageFreshness).mock.calls[0]).toEqual([
    weather.value,
    {'Referer': 'https://meteocercedilla.com/'},
  ]);
  expect(screen.getByRole('button', {name: /En plazo/})).toBeTruthy();
  fireEvent.click(screen.getByRole('button', {name: /En plazo/}));
  expect(screen.getByText('Gracia del proveedor')).toBeTruthy();
  expect(screen.getByText('60 min')).toBeTruthy();
});

it('shows a failed weather image as a card in the collapsed unavailable section and removes it after recovery', async () => {
  vi.mocked(getWeatherImageFreshness).mockResolvedValue({
    status: 'fresh',
    ageMinutes: 5,
    capturedAt: 1_798_742_400_000 - 5 * 60_000,
    captureSource: 'ocr',
    classification: 'assessed',
    uncertaintyReason: null,
    ocrReading: '31/12/2026 16:55:00',
    ocrTime: null,
    checkedAt: 1_798_742_400_000,
    refreshIntervalMinutes: 5,
    providerDelayMinutes: 0,
    refreshGraceMinutes: 60,
    freshUntilMinutes: 119,
    hideAfterMinutes: 120,
  });
  const card = await WeatherImageCard({weather, placeName: 'Cotos'});
  const {container} = render(
    <UnavailableResourcesProvider>
      <UnavailableItems/>
      {card}
    </UnavailableResourcesProvider>,
  );
  const cardElement = container.querySelector('div.bg-gray-800') as HTMLDivElement;
  const image = container.querySelector('img')!;

  fireEvent.error(image);

  expect(cardElement.isConnected).toBe(false);
  expect(screen.getByText('Recursos no disponibles')).toBeTruthy();
  expect(screen.getByText('Recursos no disponibles').closest('details')?.open).toBe(false);
  fireEvent.click(screen.getByText('Recursos no disponibles'));
  expect(screen.getByRole('img', {name: 'Temperatura'})).toBeTruthy();
  expect(screen.queryByText(/Motivo:/)).toBeNull();

  fireEvent.load(screen.getByRole('img', {name: 'Temperatura'}));

  expect(screen.queryByText('Recursos no disponibles')).toBeNull();
});