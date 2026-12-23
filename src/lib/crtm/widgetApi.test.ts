import {afterEach, describe, expect, it, vi} from 'vitest';
import emptyStopsTimesResponse from './__tests__/getStopsTimesResponse_empty_and_single_line.json';
import stopsTimesResponse from './__tests__/getStopsTimesResponse_8.json';
import {getStopsTimes} from './widgetApi';

describe('getStopsTimes', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('normalizes a single departure to an array', async () => {
    const [departure] = stopsTimesResponse.stopTimes.times.Time;
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      ...stopsTimesResponse,
      stopTimes: {
        ...stopsTimesResponse.stopTimes,
        times: {Time: departure},
      },
    }))));

    const result = await getStopsTimes('8_09199');

    expect(result.times.Time).toEqual([departure]);
  });

  it('normalizes missing departures to an empty array', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(JSON.stringify(emptyStopsTimesResponse)),
    ));

    const result = await getStopsTimes('5_63');

    expect(result.times.Time).toEqual([]);
    expect(result.linesStatus.LineStatus).toHaveLength(1);
  });
});
