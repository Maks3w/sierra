import {render, screen, within} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {getStopsTimes} from '@/lib/crtm/widgetApi';
import type {StopTimes as StopTimesResponse} from '@/lib/crtm/types/Stop';
import UnavailableItems from '@/components/UnavailableItems';
import {UnavailableResourcesProvider} from '@/components/UnavailableResources';
import StopTimes from './StopTimes';

vi.mock('@/lib/crtm/widgetApi', () => ({
  getStopsTimes: vi.fn(),
}));

const stopTimesWithoutDepartures: StopTimesResponse = {
  actualDate: '2026-12-31T10:00:00',
  stop: {
    codStop: 'stop-1',
    shortCodStop: '1',
    name: 'Test stop',
    park: 0,
    nightLinesService: 0,
  },
  times: {Time: []},
  linesStatus: {
    LineStatus: [{
      line: {codLine: 'line-1', shortDescription: 'L-1'},
      SAEStatus: true,
    }],
  },
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('StopTimes', () => {
  it('distinguishes no reported departures from a loading error', async () => {
    vi.mocked(getStopsTimes).mockResolvedValue(stopTimesWithoutDepartures);

    render(await StopTimes({stopId: 'stop-1'}));

    expect(screen.getByRole('status').textContent).toContain(
      'No hay horarios de paso disponibles en este momento para la línea L-1.',
    );
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('announces when schedule data could not be loaded', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(getStopsTimes).mockRejectedValue(new Error('timeout'));

    render(
      <UnavailableResourcesProvider>
        <UnavailableItems/>
        {await StopTimes({stopId: 'stop-1'})}
      </UnavailableResourcesProvider>,
    );

    expect(screen.getByRole('alert').textContent).toBe(
      'No se pudieron cargar los horarios de esta parada.',
    );
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByText(/tarjeta de transporte/)).toBeNull();
  });

  it('adds transport cards that timed out to the unavailable section', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(getStopsTimes).mockRejectedValue(Object.assign(new Error('Request timed out'), {
      name: 'TimeoutError',
    }));

    render(
      <UnavailableResourcesProvider>
        <UnavailableItems/>
        {await StopTimes({stopId: 'stop-1', title: 'Autobús · Parada stop-1', titleCategory: 'bus'})}
      </UnavailableResourcesProvider>,
    );

    const unavailableSummary = await screen.findByText('Recursos no disponibles');
    const unavailableGroup = unavailableSummary.closest('details')!;
    expect(unavailableGroup.open).toBe(false);
    expect(within(unavailableGroup).getByText('Autobús · Parada stop-1')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe(
      'No se pudieron cargar los horarios de esta parada.',
    );
  });
});
