import {render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {getStopsTimes} from '@/lib/crtm/widgetApi';
import type {StopTimes as StopTimesResponse} from '@/lib/crtm/types/Stop';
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

    render(await StopTimes({stopId: 'stop-1'}));

    expect(screen.getByRole('alert').textContent).toBe(
      'No se pudieron cargar los horarios de esta parada.',
    );
    expect(screen.queryByRole('status')).toBeNull();
  });
});
