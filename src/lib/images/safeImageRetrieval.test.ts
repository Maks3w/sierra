import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {imageProviders} from '@/config/imagePipelineConfig';
import {retrieveImage} from './safeImageRetrieval';

const MAX_IMAGE_BYTES = imageProviders.dgt.maxImageBytes;

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('safe image retrieval', () => {
  it('does not fetch an unregistered image URL', async () => {
    await expect(retrieveImage('https://unregistered.example/image.jpg')).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('uses no-store, rejects redirects, applies timeouts and returns image metadata', async () => {
    fetchMock.mockResolvedValue(new Response(Buffer.from('image bytes'), {
      headers: {
        'content-type': 'image/png',
        'last-modified': 'Wed, 31 Dec 2026 15:20:00 GMT',
      },
    }));

    await expect(retrieveImage(
      'https://etraffic.dgt.es/camarasEtraffic/1016.jpg',
      {headers: {'Referer': 'https://example.test/'}, cacheBust: true},
    )).resolves.toEqual({
      image: Buffer.from('image bytes'),
      contentType: 'image/png',
      lastModified: 'Wed, 31 Dec 2026 15:20:00 GMT',
    });

    const [requestedUrl, options] = fetchMock.mock.calls[0];
    expect(new URL(String(requestedUrl)).search).toMatch(/^\?t=\d+$/);
    expect(options).toMatchObject({
      headers: {'Referer': 'https://example.test/'},
      cache: 'no-store',
      redirect: 'error',
    });
    expect(options.signal).toBeInstanceOf(AbortSignal);
  });

  it('only fetches the configured origin and path, ignoring user-controlled query parameters', async () => {
    fetchMock.mockResolvedValue(new Response(Buffer.from('image bytes'), {
      headers: {'content-type': 'image/jpeg'},
    }));

    await retrieveImage(
      'https://etraffic.dgt.es/camarasEtraffic/1016.jpg?target=http://127.0.0.1',
    );

    expect(String(fetchMock.mock.calls[0][0])).toBe(
      'https://etraffic.dgt.es/camarasEtraffic/1016.jpg',
    );
  });

  it('preserves the supported timestamp query parameter', async () => {
    fetchMock.mockResolvedValue(new Response(Buffer.from('image bytes'), {
      headers: {'content-type': 'image/jpeg'},
    }));

    await retrieveImage('https://etraffic.dgt.es/camarasEtraffic/1016.jpg?t=123');

    expect(String(fetchMock.mock.calls[0][0])).toBe(
      'https://etraffic.dgt.es/camarasEtraffic/1016.jpg?t=123',
    );
  });

  it('rejects non-image responses and uses only configured fallbacks for missing content types', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    fetchMock.mockResolvedValueOnce(new Response('not an image', {
      headers: {'content-type': 'text/html'},
    }));

    await expect(retrieveImage('https://etraffic.dgt.es/camarasEtraffic/1016.jpg'))
      .resolves.toBeNull();

    const response = new Response(Buffer.from('image bytes'));
    response.headers.delete('content-type');
    fetchMock.mockResolvedValueOnce(response);
    await expect(retrieveImage('https://etraffic.dgt.es/camarasEtraffic/1016.jpg'))
      .resolves.toMatchObject({contentType: 'image/jpeg'});
    expect(warn).toHaveBeenCalledOnce();
  });

  it('applies provider headers from the registered image resource', async () => {
    fetchMock.mockResolvedValue(new Response(Buffer.from('image bytes'), {
      headers: {'content-type': 'image/jpeg'},
    }));

    await retrieveImage('https://meteosierra.com/cams/telegrafo/webcam.jpg');

    expect(fetchMock.mock.calls[0][1].headers).toEqual({
      Referer: 'https://meteosierra.com/webcams/telegrafo/',
    });
  });

  it('rejects images exceeding the maximum from content length or streamed bytes', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    fetchMock.mockResolvedValueOnce(new Response(null, {
      headers: {'content-length': String(MAX_IMAGE_BYTES + 1)},
    }));

    await expect(retrieveImage('https://etraffic.dgt.es/camarasEtraffic/1016.jpg'))
      .resolves.toBeNull();

    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(MAX_IMAGE_BYTES + 1));
      },
    });
    fetchMock.mockResolvedValueOnce(new Response(body));
    await expect(retrieveImage('https://etraffic.dgt.es/camarasEtraffic/1016.jpg'))
      .resolves.toBeNull();
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('returns null when the upstream rejects a redirect or times out', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));

    await expect(retrieveImage('https://etraffic.dgt.es/camarasEtraffic/1016.jpg'))
      .resolves.toBeNull();

    expect(fetchMock.mock.calls[0][1].redirect).toBe('error');
    expect(error).toHaveBeenCalledOnce();
  });
});