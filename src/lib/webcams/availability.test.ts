import {afterEach, describe, expect, it, vi} from 'vitest';
import {isWebcamAvailable, splitByAvailability} from './availability';
import {
  getCameraTimestampInfo,
} from './cameraTimestamp';

vi.mock('./cameraTimestamp', () => ({
  getCameraTimestampInfo: vi.fn(async () => ({
    timestamp: Date.now(),
    source: 'ocr',
    classification: 'assessed',
    uncertaintyReason: null,
    ocrReading: '31/12/2026 16:20:00',
  })),
  supportsCameraTimestamp: vi.fn((url: URL) => [
    'etraffic.dgt.es',
    'valdesqui.es',
    'meteocercedilla.com',
    'meteosierra.com',
  ].includes(url.hostname)),
}));

const DGT_CAMERA = 'https://etraffic.dgt.es/camarasEtraffic/1016.jpg';
const VALDESQUI_CAMERA = 'https://valdesqui.es/~cam/estadiumnew.jpg';

describe('webcam availability', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('keeps an image visible when its timestamp cannot be read', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    vi.mocked(getCameraTimestampInfo).mockResolvedValueOnce(null);

    expect(await isWebcamAvailable(DGT_CAMERA)).toBe(true);
    expect(getCameraTimestampInfo).toHaveBeenCalledWith(DGT_CAMERA, undefined);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps a stale image visible', async () => {
    const url = VALDESQUI_CAMERA;
    vi.mocked(getCameraTimestampInfo).mockResolvedValueOnce({
      timestamp: Date.now() - 60 * 60_000,
      source: 'ocr',
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: '31/12/2026 15:20:00',
    });

    expect(await isWebcamAvailable(url)).toBe(true);
    expect(getCameraTimestampInfo).toHaveBeenCalledWith(url, undefined);
  });

  it('keeps an uncertain OCR image available', async () => {
    vi.mocked(getCameraTimestampInfo).mockResolvedValueOnce({
      timestamp: Date.parse('2020-12-31T15:20:00.000Z'),
      source: 'ocr',
      classification: 'uncertain',
      uncertaintyReason: 'single-component',
      ocrReading: '31/12/2020 16:20:00',
    });

    expect(await isWebcamAvailable(VALDESQUI_CAMERA)).toBe(true);
  });

  it('marks a DGT placeholder as out of service', async () => {
    vi.mocked(getCameraTimestampInfo).mockResolvedValueOnce({
      timestamp: null,
      source: null,
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: null,
      outOfService: true,
    });

    expect(await isWebcamAvailable(DGT_CAMERA)).toBe(false);
  });

  it('does not check servers without a known availability check', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    expect(await isWebcamAvailable('https://example.com/webcam.jpg')).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('marks a configured out-of-service camera unavailable without requesting it', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    expect(await isWebcamAvailable({
      url: VALDESQUI_CAMERA,
      unavailableReason: 'La cámara está fuera de servicio.',
    })).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps stale Venta Marcelino images available', async () => {
    const url = 'https://meteocercedilla.com/webcams/webcamsur.jpg';
    vi.mocked(getCameraTimestampInfo).mockResolvedValueOnce({
      timestamp: Date.now() - 60 * 60 * 1000,
      source: 'ocr',
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: '31/12/2026 15:20:00',
    });

    expect(await isWebcamAvailable(url)).toBe(true);
    expect(getCameraTimestampInfo).toHaveBeenCalledWith(url, undefined);
  });

  it('passes provider headers to OCR-backed image checks', async () => {
    const source = {
      url: 'https://meteosierra.com/cams/telegrafo/webcam.jpg',
      headers: {Referer: 'https://meteosierra.com/webcams/telegrafo/'},
    };

    expect(await isWebcamAvailable(source)).toBe(true);
    expect(getCameraTimestampInfo).toHaveBeenCalledWith(source.url, source.headers);
  });

  it('does not hide Last-Modified-only cameras when currentness cannot be checked', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('timeout'));
    vi.stubGlobal('fetch', fetchMock);

    expect(await isWebcamAvailable('https://puertonavacerrada.com/webcam/WEBcamTeleg.jpg')).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('splits the items and keeps their order', async () => {
    vi.mocked(getCameraTimestampInfo).mockImplementation(async (url) => (
      url === DGT_CAMERA
        ? {
          timestamp: null,
          source: null,
          classification: 'assessed',
          uncertaintyReason: null,
          ocrReading: null,
          outOfService: true,
        }
        : {
          timestamp: Date.now(),
          source: 'ocr',
          classification: 'assessed',
          uncertaintyReason: null,
          ocrReading: '31/12/2026 16:20:00',
        }
    ));
    const other = 'https://etraffic.dgt.es/camarasEtraffic/1.jpg';

    expect(await splitByAvailability([other, DGT_CAMERA, VALDESQUI_CAMERA], (url) => url))
      .toEqual({available: [other, VALDESQUI_CAMERA], unavailable: [DGT_CAMERA]});
  });
});
