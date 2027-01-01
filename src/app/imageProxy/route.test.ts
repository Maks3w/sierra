import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import { GET } from './route';
import { NextRequest } from 'next/server';

const fetchMock = vi.fn();

describe('imageProxy route', () => {
  beforeEach(() => {
    fetchMock.mockReset().mockResolvedValue(new Response(Buffer.from('fake-image-data'), {
      headers: {'content-type': 'image/jpeg'},
    }));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('returns 400 when URL parameter is missing', async () => {
    const request = new NextRequest('http://localhost:3000/imageProxy');
    const response = await GET(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json).toEqual({ error: 'URL parameter is required' });
  });

  it('returns 403 when URL is not registered for proxying', async () => {
    const request = new NextRequest('http://localhost:3000/imageProxy?url=https://evil.com/webcam.jpg');
    const response = await GET(request);
    const json = await response.json();

    expect(response.status).toBe(403);
    expect(json).toEqual({ error: 'URL not allowed' });
  });

  it('allows URLs with proxy enabled in the image resource catalog', async () => {
    const allowedUrl = 'https://puertonavacerrada.com/webcam/WEBcamTeleg.jpg';
    const request = new NextRequest(`http://localhost:3000/imageProxy?url=${encodeURIComponent(allowedUrl + '?t=123')}`);
    const response = await GET(request);

    expect(response.status).toBe(200);
    expect(await response.text()).toBe('fake-image-data');
    expect(String(fetchMock.mock.calls[0][0])).toBe(`${allowedUrl}?t=123`);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({redirect: 'error', cache: 'no-store'});
  });

  it('allows weather image URLs with proxy enabled in the image resource catalog', async () => {
    fetchMock.mockResolvedValueOnce(new Response(Buffer.from('weather-image'), {
      headers: {'content-type': 'image/png'},
    }));

    const allowedUrl = 'https://meteocercedilla.com/estacion/heatchillcomp.png';
    const urlWithTimestamp = `${allowedUrl}?t=123`;
    const request = new NextRequest(`http://localhost:3000/imageProxy?url=${encodeURIComponent(urlWithTimestamp)}`);
    const response = await GET(request);

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('content-type')).toBe('image/png');
    expect(String(fetchMock.mock.calls[0][0])).toBe(urlWithTimestamp);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      headers: {'Referer': 'https://meteocercedilla.com/'},
      redirect: 'error',
      cache: 'no-store',
    });
  });

  it('passes custom headers configured for the image resource', async () => {
    const allowedUrl = 'https://meteosierra.com/cams/puerto-de-navacerrada/webcam.jpg';
    const request = new NextRequest(`http://localhost:3000/imageProxy?url=${encodeURIComponent(allowedUrl + '?t=123')}`);
    const response = await GET(request);

    expect(response.status).toBe(200);
    expect(String(fetchMock.mock.calls[0][0])).toBe(`${allowedUrl}?t=123`);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      headers: {'Referer': 'https://meteosierra.com/webcams/puerto-de-navacerrada/'},
      redirect: 'error',
      cache: 'no-store',
    });
  });

  it('strips timestamp when validating URL', async () => {

    const allowedUrl = 'https://puertonavacerrada.com/webcam/WEBcamTeleg.jpg';
    const urlWithTimestamp = `${allowedUrl}?999999999`;
    const request = new NextRequest(`http://localhost:3000/imageProxy?url=${encodeURIComponent(urlWithTimestamp)}`);
    const response = await GET(request);

    expect(response.status).toBe(200);
    expect(String(fetchMock.mock.calls[0][0])).toBe(urlWithTimestamp);
    expect(fetchMock.mock.calls[0][1].redirect).toBe('error');
  });

  it('does not forward arbitrary query parameters to the upstream', async () => {

    const allowedUrl = 'https://puertonavacerrada.com/webcam/WEBcamTeleg.jpg';
    const urlWithUntrustedQuery = `${allowedUrl}?t=123&redirect=https://evil.com`;
    const request = new NextRequest(`http://localhost:3000/imageProxy?url=${encodeURIComponent(urlWithUntrustedQuery)}`);
    const response = await GET(request);

    expect(response.status).toBe(200);
    expect(String(fetchMock.mock.calls[0][0])).toBe(allowedUrl);
    expect(fetchMock.mock.calls[0][1].redirect).toBe('error');
  });

  it('does not follow upstream redirects', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    fetchMock.mockRejectedValueOnce(new TypeError('redirect rejected'));
    const allowedUrl = 'https://puertonavacerrada.com/webcam/WEBcamTeleg.jpg';
    const request = new NextRequest(`http://localhost:3000/imageProxy?url=${encodeURIComponent(allowedUrl)}`);

    const response = await GET(request);
    expect(response.status).toBe(502);
    expect(fetchMock.mock.calls[0][1].redirect).toBe('error');
  });
});
