import {afterEach, describe, expect, it, vi} from 'vitest';
import {
  getCameraAgeMinutes,
  isCameraTimestampRecent,
  parseCameraTimestamp,
} from './cameraTimestamp';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('camera timestamps', () => {
  it('parses the DGT and Venta Marcelino date formats', () => {
    expect(parseCameraTimestamp('31/12/2026 11:57:02 THU'))
      .toEqual(new Date('2026-12-31T10:57:02.000Z'));
    expect(parseCameraTimestamp('31-12-2026 11:57:02'))
      .toEqual(new Date('2026-12-31T10:57:02.000Z'));
    expect(parseCameraTimestamp('31122026 11:57:02'))
      .toEqual(new Date('2026-12-31T10:57:02.000Z'));
    expect(parseCameraTimestamp('31/12 22026 11:57:02'))
      .toEqual(new Date('2026-12-31T10:57:02.000Z'));
  });

  it('parses ISO-formatted Valdesquí and Meteosierra timestamps', () => {
    expect(parseCameraTimestamp('2026-12-31 12:05:05'))
      .toEqual(new Date('2026-12-31T11:05:05.000Z'));
    expect(parseCameraTimestamp('20261231 12:00:08'))
      .toEqual(new Date('2026-12-31T11:00:08.000Z'));
    expect(parseCameraTimestamp('2026-12-31 120508'))
      .toEqual(new Date('2026-12-31T11:05:08.000Z'));
    expect(parseCameraTimestamp('2026-12-31 12:05'))
      .toEqual(new Date('2026-12-31T11:05:00.000Z'));
  });

  it('rejects invalid or unreadable timestamps', () => {
    expect(parseCameraTimestamp('')).toBeNull();
    expect(parseCameraTimestamp('31/02/2026 11:57:02')).toBeNull();
  });

  it('accepts a timestamp younger than an hour, but not one exactly an hour old', () => {
    const now = new Date('2026-12-31T11:00:00.000Z');

    expect(isCameraTimestampRecent(new Date('2026-12-31T10:00:01.000Z'), now)).toBe(true);
    expect(isCameraTimestampRecent(new Date('2026-12-31T10:00:00.000Z'), now)).toBe(false);
  });

  it('rejects timestamps more than five minutes in the future', () => {
    const now = new Date('2026-12-31T11:00:00.000Z');

    expect(isCameraTimestampRecent(new Date('2026-12-31T11:05:01.000Z'), now)).toBe(false);
  });

  it('uses Last-Modified to calculate age for cameras without a printed timestamp', async () => {
    const capturedAt = Date.parse('2026-12-31T10:00:00.000Z');
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, {
      headers: {'last-modified': new Date(capturedAt).toUTCString()},
    }));
    vi.stubGlobal('fetch', fetchMock);

    expect(await getCameraAgeMinutes(
      'https://puertonavacerrada.com/webcam/WEBcamTeleg.jpg',
      undefined,
      capturedAt + 12 * 60_000,
    )).toBe(12);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('https://puertonavacerrada.com/webcam/WEBcamTeleg.jpg'),
      expect.objectContaining({method: 'HEAD'}),
    );
  });
});
