import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {POST} from './route';

const {getCameraTimestampInfoForImageMock} = vi.hoisted(() => ({
  getCameraTimestampInfoForImageMock: vi.fn(),
}));

vi.mock('@/lib/webcams/cameraTimestamp', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/lib/webcams/cameraTimestamp')>(),
  getCameraTimestampInfoForImage: getCameraTimestampInfoForImageMock,
}));

const cameraUrl = 'https://meteosierra.com/cams/telegrafo/webcam.jpg';
const lastModified = 'Wed, 31 Dec 2026 15:20:00 GMT';
const timestampInfo = {
  timestamp: Date.parse('2026-12-31T15:20:00.000Z'),
  source: 'ocr',
  classification: 'assessed',
  uncertaintyReason: null,
  ocrReading: '31/12/2026 16:20:00',
  lastModified,
};

const createRequest = (url: string) => new Request(
  `http://localhost/cameraTimestamp?url=${encodeURIComponent(url)}`,
  {method: 'POST'},
);

describe('POST /cameraTimestamp', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset().mockResolvedValue(new Response(Buffer.from('camera bytes'), {
      headers: {'content-type': 'image/jpeg', 'last-modified': lastModified},
    }));
    vi.stubGlobal('fetch', fetchMock);
    getCameraTimestampInfoForImageMock.mockReset().mockResolvedValue(timestampInfo);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('requires an allowed camera URL before accessing the origin', async () => {
    const missingUrl = await POST(new Request('http://localhost/cameraTimestamp', {method: 'POST'}));
    const disallowedUrl = await POST(createRequest('https://evil.example/camera.jpg'));

    expect(missingUrl.status).toBe(400);
    expect(disallowedUrl.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('downloads the configured image with provider headers and returns its OCR evaluation', async () => {
    const response = await POST(createRequest(cameraUrl));

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual(timestampInfo);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0][1].headers).toEqual({
      Referer: 'https://meteosierra.com/webcams/telegrafo/',
    });
    expect(getCameraTimestampInfoForImageMock).toHaveBeenCalledWith(
      cameraUrl,
      Buffer.from('camera bytes'),
      lastModified,
    );
  });

  it('returns a gateway error when the origin cannot be downloaded', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));

    const response = await POST(createRequest(cameraUrl));

    expect(response.status).toBe(502);
    expect(getCameraTimestampInfoForImageMock).not.toHaveBeenCalled();
  });

  it('rejects non-image and oversized origin responses before OCR', async () => {
    fetchMock.mockResolvedValueOnce(new Response('not an image', {
      headers: {'content-type': 'text/html'},
    }));
    const nonImage = await POST(createRequest(cameraUrl));

    fetchMock.mockResolvedValueOnce(new Response(null, {
      headers: {
        'content-type': 'image/jpeg',
        'content-length': String(10 * 1024 * 1024 + 1),
      },
    }));
    const oversized = await POST(createRequest(cameraUrl));

    expect(nonImage.status).toBe(502);
    expect(oversized.status).toBe(502);
    expect(getCameraTimestampInfoForImageMock).not.toHaveBeenCalled();
  });
});