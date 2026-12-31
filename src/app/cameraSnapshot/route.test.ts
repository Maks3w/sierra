import {beforeEach, describe, expect, it, vi} from 'vitest';
import {GET, POST} from './route';

const {getCameraSnapshotMock, getCameraTimestampInfoForImageMock} = vi.hoisted(() => ({
  getCameraSnapshotMock: vi.fn(),
  getCameraTimestampInfoForImageMock: vi.fn(),
}));

vi.mock('@/lib/webcams/cameraTimestamp', () => ({
  getCameraSnapshot: getCameraSnapshotMock,
  getCameraTimestampInfoForImage: getCameraTimestampInfoForImageMock,
  MAX_CAMERA_IMAGE_BYTES: 10 * 1024 * 1024,
}));

const snapshot = {
  image: Buffer.from('camera image'),
  contentType: 'image/jpeg',
  lastModified: 'Wed, 31 Dec 2026 15:20:00 GMT',
};

describe('/cameraSnapshot', () => {
  beforeEach(() => {
    getCameraSnapshotMock.mockReset().mockResolvedValue(snapshot);
    getCameraTimestampInfoForImageMock.mockReset().mockResolvedValue({
      timestamp: Date.parse('2026-12-31T15:20:00.000Z'),
      source: 'ocr',
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: '31/12/2026 16:20:00',
      ocrTime: '16:20:00',
    });
  });

  it('requires a URL and rejects unconfigured destinations', async () => {
    const missingUrl = await GET(new Request('http://localhost/cameraSnapshot'));
    const disallowedUrl = await GET(new Request(
      `http://localhost/cameraSnapshot?url=${encodeURIComponent('https://evil.example/cam.jpg')}`,
    ));

    expect(missingUrl.status).toBe(400);
    expect(disallowedUrl.status).toBe(403);
    expect(getCameraSnapshotMock).not.toHaveBeenCalled();
  });

  it('returns the configured image without waiting for timestamp verification', async () => {
    const cameraUrl = 'https://valdesqui.es/~cam/parkingnew.jpg';
    const response = await GET(new Request(
      `http://localhost/cameraSnapshot?url=${encodeURIComponent(cameraUrl)}`,
    ));

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('x-camera-timestamp')).toBeNull();
    expect(response.headers.get('x-camera-last-modified')).toBe(snapshot.lastModified);
    expect(Buffer.from(await response.arrayBuffer())).toEqual(snapshot.image);
    expect(getCameraTimestampInfoForImageMock).not.toHaveBeenCalled();
    expect(getCameraSnapshotMock).toHaveBeenCalledWith(cameraUrl, undefined);
  });

  it('allows only the fixed DGT camera path shape for dynamic road cameras', async () => {
    const cameraUrl = 'https://etraffic.dgt.es/camarasEtraffic/1016.jpg';
    const response = await GET(new Request(
      `http://localhost/cameraSnapshot?url=${encodeURIComponent(cameraUrl)}`,
    ));
    const queryInjection = await GET(new Request(
      `http://localhost/cameraSnapshot?url=${encodeURIComponent(`${cameraUrl}?redirect=https://evil.example`)}`,
    ));

    expect(response.status).toBe(200);
    expect(queryInjection.status).toBe(403);
    expect(getCameraSnapshotMock).toHaveBeenCalledTimes(1);
    expect(getCameraSnapshotMock).toHaveBeenCalledWith(cameraUrl, undefined);
  });

  it('returns a gateway error when the upstream snapshot cannot be read', async () => {
    getCameraSnapshotMock.mockResolvedValueOnce(null);
    const response = await GET(new Request(
      `http://localhost/cameraSnapshot?url=${encodeURIComponent('https://valdesqui.es/~cam/parkingnew.jpg')}`,
    ));

    expect(response.status).toBe(502);
  });

  it('verifies the exact submitted image only for configured camera destinations', async () => {
    const cameraUrl = 'https://valdesqui.es/~cam/parkingnew.jpg';
    const image = Buffer.from('loaded camera image');
    const response = await POST(new Request(
      `http://localhost/cameraSnapshot?url=${encodeURIComponent(cameraUrl)}`,
      {
        method: 'POST',
        headers: {
          'content-type': 'image/jpeg',
          'x-camera-last-modified': snapshot.lastModified,
        },
        body: image,
      },
    ));
    const disallowed = await POST(new Request(
      `http://localhost/cameraSnapshot?url=${encodeURIComponent('https://evil.example/cam.jpg')}`,
      {method: 'POST', headers: {'content-type': 'image/jpeg'}, body: image},
    ));

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toMatchObject({
      source: 'ocr',
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: '31/12/2026 16:20:00',
    });
    expect(getCameraTimestampInfoForImageMock).toHaveBeenCalledWith(
      cameraUrl,
      image,
      snapshot.lastModified,
    );
    expect(disallowed.status).toBe(403);
    expect(getCameraTimestampInfoForImageMock).toHaveBeenCalledTimes(1);
  });

  it('transports an uncertain OCR reading in its JSON response', async () => {
    const cameraUrl = 'https://valdesqui.es/~cam/parkingnew.jpg';
    const timestampInfo = {
      timestamp: Date.parse('2020-12-31T15:20:00.000Z'),
      source: 'ocr',
      classification: 'uncertain',
      uncertaintyReason: 'single-component',
      ocrReading: '31/12/2020 16:20:00',
    };
    getCameraTimestampInfoForImageMock.mockResolvedValueOnce(timestampInfo);

    const response = await POST(new Request(
      `http://localhost/cameraSnapshot?url=${encodeURIComponent(cameraUrl)}`,
      {
        method: 'POST',
        headers: {'content-type': 'image/jpeg'},
        body: Buffer.from('loaded camera image'),
      },
    ));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(timestampInfo);
  });

  it('rejects timestamp verification requests without an image content type', async () => {
    const response = await POST(new Request(
      `http://localhost/cameraSnapshot?url=${encodeURIComponent('https://valdesqui.es/~cam/parkingnew.jpg')}`,
      {method: 'POST', body: 'not an image'},
    ));

    expect(response.status).toBe(415);
    expect(getCameraTimestampInfoForImageMock).not.toHaveBeenCalled();
  });
});