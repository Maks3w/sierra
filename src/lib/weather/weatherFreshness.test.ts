import {afterEach, describe, expect, it, vi} from 'vitest';
import {getWeatherImageFreshness} from './weatherFreshness';
import {getCameraTimestampInfo, isCameraTimestampRecent} from '@/lib/webcams/cameraTimestamp';

vi.mock('@/lib/webcams/cameraTimestamp', () => ({
  getCameraTimestampInfo: vi.fn(),
  isCameraTimestampRecent: vi.fn(),
}));

const NOW = Date.parse('2026-12-31T12:00:00.000Z');

describe('weather image freshness', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('uses the webcam freshness check for recent weather images', async () => {
    vi.mocked(getCameraTimestampInfo).mockResolvedValue({
      timestamp: NOW - 59 * 60_000,
      source: 'ocr',
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: '31/12/2026 13:01:00',
      lastModified: 'Wed, 31 Dec 2026 11:01:00 GMT',
    });
    vi.mocked(isCameraTimestampRecent).mockReturnValue(true);

    await expect(getWeatherImageFreshness(
      'https://meteosierra.com/weewx/puerto/banner.png',
      {Referer: 'https://meteosierra.com/'},
      'Navacerrada',
      NOW,
    )).resolves.toEqual({
      status: 'fresh',
      ageMinutes: 59,
      capturedAt: NOW - 59 * 60_000,
      captureSource: 'ocr',
      lastModified: 'Wed, 31 Dec 2026 11:01:00 GMT',
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: '31/12/2026 13:01:00',
      ocrTime: null,
      checkedAt: NOW,
      freshUntilMinutes: 59,
      hideAfterMinutes: 60,
    });
    expect(getCameraTimestampInfo).toHaveBeenCalledWith(
      'https://meteosierra.com/weewx/puerto/banner.png',
      {Referer: 'https://meteosierra.com/'},
    );
  });

  it('treats a one-hour-old Navacerrada image as frozen', async () => {
    vi.mocked(getCameraTimestampInfo).mockResolvedValue({
      timestamp: NOW - 60 * 60_000,
      source: 'ocr',
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: '31/12/2026 12:00:00',
    });
    vi.mocked(isCameraTimestampRecent).mockReturnValue(false);

    await expect(getWeatherImageFreshness(
      'https://meteosierra.com/weewx/puerto/banner.png',
      undefined,
      'Navacerrada',
      NOW,
    )).resolves.toEqual({
      status: 'frozen',
      ageMinutes: 60,
      capturedAt: NOW - 60 * 60_000,
      captureSource: 'ocr',
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: '31/12/2026 12:00:00',
      ocrTime: null,
      checkedAt: NOW,
      freshUntilMinutes: 59,
      hideAfterMinutes: 60,
    });
  });

  it.each([60, 720])('warns for a Cotos image that is %i minutes old', async (ageMinutes) => {
    vi.mocked(getCameraTimestampInfo).mockResolvedValue({
      timestamp: NOW - ageMinutes * 60_000,
      source: 'ocr',
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: '31/12/2026 16:00:00',
    });
    vi.mocked(isCameraTimestampRecent).mockReturnValue(false);

    await expect(getWeatherImageFreshness(
      'https://meteocercedilla.com/estacion/heatchillcomp.png',
      undefined,
      'Cotos',
      NOW,
    )).resolves.toEqual({
      status: 'warning',
      ageMinutes,
      capturedAt: NOW - ageMinutes * 60_000,
      captureSource: 'ocr',
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: '31/12/2026 16:00:00',
      ocrTime: null,
      checkedAt: NOW,
      freshUntilMinutes: 59,
      hideAfterMinutes: 721,
    });
  });

  it('treats a Cotos image older than twelve hours as frozen', async () => {
    vi.mocked(getCameraTimestampInfo).mockResolvedValue({
      timestamp: NOW - (12 * 60 + 1) * 60_000,
      source: 'ocr',
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: '31/12/2026 04:00:00',
    });
    vi.mocked(isCameraTimestampRecent).mockReturnValue(false);

    await expect(getWeatherImageFreshness(
      'https://meteocercedilla.com/estacion/heatchillcomp.png',
      undefined,
      'Cotos',
      NOW,
    )).resolves.toEqual({
      status: 'frozen',
      ageMinutes: 721,
      capturedAt: NOW - (12 * 60 + 1) * 60_000,
      captureSource: 'ocr',
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: '31/12/2026 04:00:00',
      ocrTime: null,
      checkedAt: NOW,
      freshUntilMinutes: 59,
      hideAfterMinutes: 721,
    });
  });

  it('freezes a Cotos image immediately after twelve hours', async () => {
    vi.mocked(getCameraTimestampInfo).mockResolvedValue({
      timestamp: NOW - 12 * 60 * 60_000 - 1,
      source: 'ocr',
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: '31/12/2026 04:00:00',
    });
    vi.mocked(isCameraTimestampRecent).mockReturnValue(false);

    await expect(getWeatherImageFreshness(
      'https://meteocercedilla.com/estacion/heatchillcomp.png',
      undefined,
      'Cotos',
      NOW,
    )).resolves.toEqual({
      status: 'frozen',
      ageMinutes: 720,
      capturedAt: NOW - 12 * 60 * 60_000 - 1,
      captureSource: 'ocr',
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: '31/12/2026 04:00:00',
      ocrTime: null,
      checkedAt: NOW,
      freshUntilMinutes: 59,
      hideAfterMinutes: 721,
    });
  });

  it('keeps displaying an image when its age cannot be determined', async () => {
    vi.mocked(getCameraTimestampInfo).mockResolvedValue(null);

    await expect(getWeatherImageFreshness(
      'https://meteocercedilla.com/estacion/heatchillcomp.png',
      undefined,
      'Cotos',
      NOW,
    )).resolves.toEqual({
      status: 'unknown',
      ageMinutes: null,
      capturedAt: null,
      captureSource: null,
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: null,
      ocrTime: null,
      checkedAt: NOW,
      freshUntilMinutes: 59,
      hideAfterMinutes: 721,
    });
  });

  it('does not classify uncertain OCR as fresh, frozen, or a Cotos warning', async () => {
    vi.mocked(getCameraTimestampInfo).mockResolvedValue({
      timestamp: Date.parse('2020-12-31T15:20:00.000Z'),
      source: 'ocr',
      classification: 'uncertain',
      uncertaintyReason: 'single-component',
      ocrReading: '31/12/2020 16:20:00',
    });

    await expect(getWeatherImageFreshness(
      'https://meteocercedilla.com/estacion/heatchillcomp.png',
      undefined,
      'Cotos',
      NOW,
    )).resolves.toMatchObject({
      status: 'unknown',
      ageMinutes: null,
      capturedAt: Date.parse('2020-12-31T15:20:00.000Z'),
      captureSource: 'ocr',
      classification: 'uncertain',
      uncertaintyReason: 'single-component',
      ocrReading: '31/12/2020 16:20:00',
    });
    expect(isCameraTimestampRecent).not.toHaveBeenCalled();
  });

  it('preserves assessed Last-Modified timestamps', async () => {
    vi.mocked(getCameraTimestampInfo).mockResolvedValue({
      timestamp: NOW - 5 * 60_000,
      source: 'last-modified',
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: null,
    });
    vi.mocked(isCameraTimestampRecent).mockReturnValue(true);

    await expect(getWeatherImageFreshness(
      'https://puertonavacerrada.com/webcam/WEBcamTeleg.jpg',
      undefined,
      'Navacerrada',
      NOW,
    )).resolves.toMatchObject({
      status: 'fresh',
      ageMinutes: 5,
      captureSource: 'last-modified',
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: null,
    });
  });
});