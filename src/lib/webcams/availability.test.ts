import {afterEach, describe, expect, it, vi} from 'vitest';
import {isWebcamAvailable, splitByAvailability} from './availability';

const DGT_CAMERA = 'https://etraffic.dgt.es/camarasEtraffic/1016.jpg';
const VALDESQUI_CAMERA = 'https://valdesqui.es/~cam/estadiumnew.jpg';
const head = (size: number) => new Response(null, {headers: {'content-length': String(size)}});

describe('webcam availability', () => {
  afterEach(() => vi.unstubAllGlobals());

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

  it('does not check servers without a known placeholder', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    expect(await isWebcamAvailable('https://meteocercedilla.com/webcams/webcamsur.jpg')).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('splits the items and keeps their order', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => head(url.includes('1016') ? 32634 : 1)));
    const other = 'https://etraffic.dgt.es/camarasEtraffic/1.jpg';

    expect(await splitByAvailability([other, DGT_CAMERA, VALDESQUI_CAMERA], (url) => url))
      .toEqual({available: [other, VALDESQUI_CAMERA], unavailable: [DGT_CAMERA]});
  });
});
