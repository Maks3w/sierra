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
      refreshIntervalMinutes: 5,
      providerDelayMinutes: 0,
      refreshGraceMinutes: 60,
      freshUntilMinutes: 119,
      hideAfterMinutes: 120,
    });
    expect(getCameraTimestampInfo).toHaveBeenCalledWith(
      'https://meteosierra.com/weewx/puerto/banner.png',
      {Referer: 'https://meteosierra.com/'},
    );
  });

  it('keeps a Navacerrada image fresh through the default grace period', async () => {
    vi.mocked(getCameraTimestampInfo).mockResolvedValue({
      timestamp: NOW - 119 * 60_000,
      source: 'ocr',
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: '31/12/2026 10:01:00',
    });
    vi.mocked(isCameraTimestampRecent).mockImplementation((timestamp, currentTime, freshness) => (
      (currentTime?.getTime() ?? NOW) - timestamp.getTime() < (freshness?.maxAgeMs ?? 0)
    ));

    await expect(getWeatherImageFreshness(
      'https://meteosierra.com/weewx/puerto/banner.png',
      undefined,
      NOW,
    )).resolves.toEqual({
      status: 'fresh',
      ageMinutes: 119,
      capturedAt: NOW - 119 * 60_000,
      captureSource: 'ocr',
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: '31/12/2026 10:01:00',
      ocrTime: null,
      checkedAt: NOW,
      refreshIntervalMinutes: 5,
      providerDelayMinutes: 0,
      refreshGraceMinutes: 60,
      freshUntilMinutes: 119,
      hideAfterMinutes: 120,
    });
  });

  it('keeps a weather image fresh through its configured grace period', async () => {
    vi.mocked(getCameraTimestampInfo).mockResolvedValue({
      timestamp: NOW - 74 * 60_000,
      source: 'ocr',
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: '31/12/2026 10:46:00',
    });
    vi.mocked(isCameraTimestampRecent).mockImplementation((timestamp, currentTime, freshness) => (
      (currentTime?.getTime() ?? NOW) - timestamp.getTime() < (freshness?.maxAgeMs ?? 0)
    ));

    await expect(getWeatherImageFreshness(
      'https://meteosierra.com/weewx/puerto/banner.png',
      undefined,
      NOW,
    )).resolves.toMatchObject({
      status: 'fresh',
      ageMinutes: 74,
      refreshGraceMinutes: 60,
      freshUntilMinutes: 119,
      hideAfterMinutes: 120,
    });
  });

  it('marks a weather image stale after its configured freshness period and grace', async () => {
    vi.mocked(getCameraTimestampInfo).mockResolvedValue({
      timestamp: NOW - 121 * 60_000,
      source: 'ocr',
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: '31/12/2026 08:59:00',
    });
    vi.mocked(isCameraTimestampRecent).mockImplementation((timestamp, currentTime, freshness) => (
      (currentTime?.getTime() ?? NOW) - timestamp.getTime() < (freshness?.maxAgeMs ?? 0)
    ));

    await expect(getWeatherImageFreshness(
      'https://meteosierra.com/weewx/puerto/banner.png',
      undefined,
      NOW,
    )).resolves.toMatchObject({
      status: 'frozen',
      ageMinutes: 121,
      refreshGraceMinutes: 60,
      freshUntilMinutes: 119,
      hideAfterMinutes: 120,
    });
  });

  it('uses the resource warning window regardless of the place where it is displayed', async () => {
    vi.mocked(getCameraTimestampInfo).mockResolvedValue({
      timestamp: NOW - 120 * 60_000,
      source: 'ocr',
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: '31/12/2026 10:00:00',
    });
    vi.mocked(isCameraTimestampRecent).mockReturnValue(false);

    await expect(getWeatherImageFreshness(
      'https://meteocercedilla.com/estacion/heatchillcomp.png',
      undefined,
      NOW,
    )).resolves.toMatchObject({
      status: 'warning',
      refreshGraceMinutes: 60,
      freshUntilMinutes: 119,
      hideAfterMinutes: 721,
    });
  });

  it.each([120, 720])('warns for a configured image that is %i minutes old', async (ageMinutes) => {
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
      refreshIntervalMinutes: 5,
      providerDelayMinutes: 0,
      refreshGraceMinutes: 60,
      freshUntilMinutes: 119,
      hideAfterMinutes: 721,
    });
  });

  it('treats a configured image older than its warning window as frozen', async () => {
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
      refreshIntervalMinutes: 5,
      providerDelayMinutes: 0,
      refreshGraceMinutes: 60,
      freshUntilMinutes: 119,
      hideAfterMinutes: 721,
    });
  });

  it('freezes a configured image just beyond its warning window', async () => {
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
      refreshIntervalMinutes: 5,
      providerDelayMinutes: 0,
      refreshGraceMinutes: 60,
      freshUntilMinutes: 119,
      hideAfterMinutes: 721,
    });
  });

  it('keeps displaying an image when its age cannot be determined', async () => {
    vi.mocked(getCameraTimestampInfo).mockResolvedValue(null);

    await expect(getWeatherImageFreshness(
      'https://meteocercedilla.com/estacion/heatchillcomp.png',
      undefined,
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
      refreshIntervalMinutes: 5,
      providerDelayMinutes: 0,
      refreshGraceMinutes: 60,
      freshUntilMinutes: 119,
      hideAfterMinutes: 721,
    });
  });

  it('does not classify uncertain OCR as fresh, frozen, or a configured warning', async () => {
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