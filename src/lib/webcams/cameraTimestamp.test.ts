import {afterEach, describe, expect, it, vi} from 'vitest';
import {imageProviders} from '@/config/imagePipelineConfig';
import {
  getCameraFreshness,
  getCameraAgeMinutes,
  isUnavailablePlaceholderText,
  isCameraTimestampRecent,
  parseCameraTimeOnlyTimestamp,
  parseCameraTimestamp,
  supportsCameraTimestamp,
} from './cameraTimestamp';

afterEach(() => {
  vi.unstubAllGlobals();
});

const parseMadridTimestamp = (text: string) => parseCameraTimestamp(text, 'Europe/Madrid');
const cameraFreshness = imageProviders.dgt.freshness;

describe('camera timestamps', () => {
  it('parses the DGT and Venta Marcelino date formats', () => {
    expect(parseMadridTimestamp('31/12/2026 11:57:02 THU'))
      .toEqual(new Date('2026-12-31T10:57:02.000Z'));
    expect(parseMadridTimestamp('31-12-2026 11:57:02'))
      .toEqual(new Date('2026-12-31T10:57:02.000Z'));
    expect(parseMadridTimestamp('31122026 11:57:02'))
      .toEqual(new Date('2026-12-31T10:57:02.000Z'));
    expect(parseMadridTimestamp('31/12 22026 11:57:02'))
      .toEqual(new Date('2026-12-31T10:57:02.000Z'));
  });

  it('parses ISO-formatted Valdesquí and Meteosierra timestamps', () => {
    expect(parseMadridTimestamp('2026-12-31 12:05:05'))
      .toEqual(new Date('2026-12-31T11:05:05.000Z'));
    expect(parseMadridTimestamp('20261231 12:00:08'))
      .toEqual(new Date('2026-12-31T11:00:08.000Z'));
    expect(parseMadridTimestamp('2026-12-31 120508'))
      .toEqual(new Date('2026-12-31T11:05:08.000Z'));
    expect(parseMadridTimestamp('2026-12-31 12:05'))
      .toEqual(new Date('2026-12-31T11:05:00.000Z'));
  });

  it('parses complete Valdesquí camera headers', () => {
    expect(parseMadridTimestamp('PARKING - 2026-12-31 16:12:26'))
      .toEqual(new Date('2026-12-31T15:12:26.000Z'));
    expect(parseMadridTimestamp('COTA 1800 - 2026-12-31 16:15:04'))
      .toEqual(new Date('2026-12-31T15:15:04.000Z'));
  });

  it('parses timestamps in an explicitly configured time zone', () => {
    expect(parseCameraTimestamp('31-12-2026 13:00', 'UTC'))
      .toEqual(new Date('2026-12-31T13:00:00.000Z'));
  });

  it('rejects nonexistent local times and accepts an ambiguous DST time', () => {
    expect(parseCameraTimestamp('29/03/2026 02:30:00', 'Europe/Madrid')).toBeNull();
    expect(parseCameraTimestamp('25/10/2026 02:30:00', 'Europe/Madrid'))
      .toEqual(new Date('2026-10-25T01:30:00.000Z'));
  });

  it('recovers a DMY date when OCR mistakes a slash for a digit', () => {
    expect(parseMadridTimestamp('31712-2026 15:12:04'))
      .toEqual(new Date('2026-12-31T14:12:04.000Z'));
  });

  it('rejects a timestamp when OCR leaves trailing seconds outside the match', () => {
    expect(parseMadridTimestamp('31-12-2026 1 17:34:30')).toBeNull();
  });

  it('rejects second-less timestamps followed by stray OCR digits', () => {
    expect(parseMadridTimestamp('31212-2026 17: 48 14 40 56: : : 48')).toBeNull();
    expect(parseMadridTimestamp('- / 0\n1412-2020 117 8:\n:\n/ 7')).toBeNull();
    expect(parseMadridTimestamp('31/12/2026 11:57 THU'))
      .toEqual(new Date('2026-12-31T10:57:00.000Z'));
    expect(parseMadridTimestamp('2026-12-31 12:05'))
      .toEqual(new Date('2026-12-31T11:05:00.000Z'));
  });

  it('handles leap years, midnight rollovers, and DST edges accurately', () => {
    expect(parseCameraTimestamp('29/02/2020 12:00:00', 'Europe/Madrid'))
      .toEqual(new Date('2020-02-29T11:00:00.000Z'));
    expect(parseCameraTimestamp('29/02/2021 12:00:00', 'Europe/Madrid')).toBeNull();
    expect(parseCameraTimestamp('31/12/2026 23:59:59', 'Europe/Madrid'))
      .toEqual(new Date('2026-12-31T22:59:59.000Z'));
    expect(parseCameraTimestamp('01/01/2027 00:00:01', 'Europe/Madrid'))
      .toEqual(new Date('2026-12-31T23:00:01.000Z'));
    expect(parseCameraTimestamp('29/03/2026 01:59:59', 'Europe/Madrid'))
      .toEqual(new Date('2026-03-29T00:59:59.000Z'));
    expect(parseCameraTimestamp('29/03/2026 03:00:00', 'Europe/Madrid'))
      .toEqual(new Date('2026-03-29T01:00:00.000Z'));
  });

  it('keeps the date and minute when OCR misreads the seconds', () => {
    expect(parseMadridTimestamp('31-12-2026 14:49:99'))
      .toEqual(new Date('2026-12-31T13:49:00.000Z'));
  });

  it('resolves a time-only Valdesqui stamp to the nearest local date', () => {
    const now = new Date('2026-12-31T13:40:00.000Z');
    const timestamp = parseCameraTimeOnlyTimestamp('14: 35:09', 'Europe/Madrid', now);

    expect(timestamp).toEqual(new Date('2026-12-31T13:35:09.000Z'));
    expect(isCameraTimestampRecent(timestamp!, now, cameraFreshness)).toBe(true);
  });

  it('resolves time-only stamps across midnight', () => {
    expect(parseCameraTimeOnlyTimestamp(
      '23:59:00',
      'Europe/Madrid',
      new Date('2027-01-01T00:01:00.000Z'),
    )).toEqual(new Date('2026-12-31T22:59:00.000Z'));
  });

  it('finds the time within an OCR line containing other text', () => {
    expect(parseCameraTimeOnlyTimestamp(
      'COTA 1800 - 2026-12-31 14: 50:05',
      'Europe/Madrid',
      new Date('2026-12-31T13:55:00.000Z'),
    )).toEqual(new Date('2026-12-31T13:50:05.000Z'));
  });

  it('rejects invalid or unreadable timestamps', () => {
    expect(parseMadridTimestamp('')).toBeNull();
    expect(parseMadridTimestamp('31/02/2026 11:57:02')).toBeNull();
    expect(parseCameraTimeOnlyTimestamp('25:80:00', 'Europe/Madrid')).toBeNull();
    expect(parseCameraTimeOnlyTimestamp('17:30:12:34', 'Europe/Madrid')).toBeNull();
  });

  it('recognizes configured image-unavailable placeholder text from OCR', () => {
    const placeholder = 'imagen no disponible';
    expect(isUnavailablePlaceholderText('IMAGEN\nNODISPONIBLE', placeholder)).toBe(true);
    expect(isUnavailablePlaceholderText('Imágen: no disponible', placeholder)).toBe(true);
    expect(isUnavailablePlaceholderText('M-601 PK 12.5', placeholder)).toBe(false);
    expect(isUnavailablePlaceholderText('Any text', '')).toBe(false);
  });

  it('resolves camera timestamp profiles from configured resources and provider defaults', () => {
    expect(supportsCameraTimestamp(new URL(
      'https://meteosierra.com/cams/telegrafo/webcam.jpg',
    ))).toBe(true);
    expect(supportsCameraTimestamp(new URL(
      'https://etraffic.dgt.es/camarasEtraffic/161042.jpg',
    ))).toBe(true);
    expect(supportsCameraTimestamp(new URL(
      'https://valdesqui.es/~cam/parkingnew.jpg',
    ))).toBe(true);
    expect(supportsCameraTimestamp(new URL(
      'https://valdesqui.es/~cam/cota1800new.jpg',
    ))).toBe(true);
    expect(supportsCameraTimestamp(new URL(
      'https://puertonavacerrada.com/webcam/WEBcamTeleg.jpg',
    ))).toBe(false);
  });

  it('accepts a timestamp younger than an hour, but not one exactly an hour old', () => {
    const now = new Date('2026-12-31T11:00:00.000Z');

    expect(isCameraTimestampRecent(new Date('2026-12-31T10:00:01.000Z'), now, cameraFreshness)).toBe(true);
    expect(isCameraTimestampRecent(new Date('2026-12-31T10:00:00.000Z'), now, cameraFreshness)).toBe(false);
  });

  it('rejects timestamps more than five minutes in the future', () => {
    const now = new Date('2026-12-31T11:00:00.000Z');

    expect(isCameraTimestampRecent(new Date('2026-12-31T11:05:01.000Z'), now, cameraFreshness)).toBe(false);
  });

  it('uses Last-Modified to calculate age for cameras without a printed timestamp', async () => {
    const capturedAt = Date.parse('2026-12-31T10:00:00.000Z');
    const fetchMock = vi.fn().mockImplementation(() => new Response('camera image', {
      headers: {
        'content-type': 'image/jpeg',
        'last-modified': new Date(capturedAt).toUTCString(),
      },
    }));
    vi.stubGlobal('fetch', fetchMock);

    expect(await getCameraAgeMinutes(
      'https://puertonavacerrada.com/webcam/WEBcamTeleg.jpg',
      undefined,
      capturedAt + 12 * 60_000,
    )).toBe(12);
    await expect(getCameraFreshness(
      'https://puertonavacerrada.com/webcam/WEBcamTeleg.jpg',
      undefined,
      capturedAt + 12 * 60_000,
    )).resolves.toEqual({
      ageMinutes: 12,
      capturedAt,
      lastModified: new Date(capturedAt).toUTCString(),
      hideAfterMinutes: 60,
      captureSource: 'last-modified',
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: null,
      ocrTime: null,
      outOfService: false,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    for (const [request, options] of fetchMock.mock.calls) {
      const requestUrl = new URL(String(request));
      expect(requestUrl.origin + requestUrl.pathname)
        .toBe('https://puertonavacerrada.com/webcam/WEBcamTeleg.jpg');
      expect(requestUrl.searchParams.has('t')).toBe(true);
      expect(options).toEqual(expect.objectContaining({cache: 'no-store', redirect: 'error'}));
      expect(options).not.toHaveProperty('method', 'HEAD');
    }
  });
});
