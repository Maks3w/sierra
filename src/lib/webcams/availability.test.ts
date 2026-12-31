import {afterEach, describe, expect, it, vi} from 'vitest';
import {isWebcamAvailable, splitByAvailability} from './availability';
import {
  getCameraTimestamp,
  isCameraTimestampRecent,
} from './cameraTimestamp';

vi.mock('./cameraTimestamp', () => ({
  getCameraTimestamp: vi.fn(async () => Date.now()),
  isCameraTimestampRecent: vi.fn((timestamp: Date) => Boolean(timestamp)),
  supportsCameraTimestamp: vi.fn((url: URL) => [
    'etraffic.dgt.es',
    'valdesqui.es',
    'meteocercedilla.com',
    'meteosierra.com',
  ].includes(url.hostname)),
}));

const DGT_CAMERA = 'https://etraffic.dgt.es/camarasEtraffic/1016.jpg';
const VALDESQUI_CAMERA = 'https://valdesqui.es/~cam/estadiumnew.jpg';
const head = (size: number) => new Response(null, {headers: {'content-length': String(size)}});

describe('webcam availability', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it.each([[DGT_CAMERA, 32634], [VALDESQUI_CAMERA, 89746]])(
    'detects the placeholder of %s by its size',
    async (url, size) => {
      const fetchMock = vi.fn().mockResolvedValue(head(size));
      vi.stubGlobal('fetch', fetchMock);

      expect(await isWebcamAvailable(url)).toBe(false);
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining(url),
        expect.objectContaining({method: 'HEAD'}),
      );
    },
  );

  it('accepts images of any other size', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(head(193997)));

    expect(await isWebcamAvailable(DGT_CAMERA)).toBe(true);
  });

  it('keeps the camera when the check fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('timeout')));

    expect(await isWebcamAvailable(DGT_CAMERA)).toBe(true);
  });

  it('does not check servers without a known availability check', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    expect(await isWebcamAvailable('https://example.com/webcam.jpg')).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('uses the printed timestamp for Venta Marcelino camera availability', async () => {
    const url = 'https://meteocercedilla.com/webcams/webcamsur.jpg';
    vi.mocked(getCameraTimestamp).mockResolvedValueOnce(Date.now() - 60 * 60 * 1000);
    vi.mocked(isCameraTimestampRecent).mockReturnValueOnce(false);

    expect(await isWebcamAvailable(url)).toBe(false);
    expect(getCameraTimestamp).toHaveBeenCalledWith(url, undefined);
  });

  it('passes provider headers to OCR-backed image checks', async () => {
    const source = {
      url: 'https://meteosierra.com/cams/telegrafo/webcam.jpg',
      headers: {Referer: 'https://meteosierra.com/webcams/telegrafo/'},
    };

    expect(await isWebcamAvailable(source)).toBe(true);
    expect(getCameraTimestamp).toHaveBeenCalledWith(source.url, source.headers);
  });

  it('checks Last-Modified for SkiNavacerrada', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(null, {headers: {'last-modified': new Date().toUTCString()}}),
    );
    vi.stubGlobal('fetch', fetchMock);

    expect(await isWebcamAvailable('https://puertonavacerrada.com/webcam/WEBcamTeleg.jpg')).toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('https://puertonavacerrada.com/webcam/WEBcamTeleg.jpg'),
      expect.objectContaining({method: 'HEAD'}),
    );
  });

  it('marks sources without an image timestamp stale from Last-Modified', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      new Response(null, {
        headers: {'last-modified': new Date(Date.now() - 60 * 60 * 1000 - 1).toUTCString()},
      }),
    ));
    vi.mocked(isCameraTimestampRecent).mockReturnValueOnce(false);

    expect(await isWebcamAvailable('https://puertonavacerrada.com/webcam/WEBcamTeleg.jpg')).toBe(false);
  });

  it('splits the items and keeps their order', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => head(url.includes('1016') ? 32634 : 1)));
    const other = 'https://etraffic.dgt.es/camarasEtraffic/1.jpg';

    expect(await splitByAvailability([other, DGT_CAMERA, VALDESQUI_CAMERA], (url) => url))
      .toEqual({available: [other, VALDESQUI_CAMERA], unavailable: [DGT_CAMERA]});
  });
});
