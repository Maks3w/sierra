import {beforeEach, describe, expect, it, vi} from 'vitest';
import {GET} from './route';

describe('GET /api/roads/traffic-snapshot/image', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => (
      new Response(new Uint8Array([1, 2, 3]), {headers: {'Content-Type': 'image/png'}})
    )));
  });

  it('returns an SVG containing every fetched PMV pictogram', async () => {
    const response = await GET(new Request('https://example.com/api/image?icons=P31I,S118'));
    const svg = await response.text();

    expect(response.status, svg).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('image/svg+xml');
    expect(svg.match(/<image /g)).toHaveLength(2);
    expect(svg).toContain('data:image/png;base64,AQID');
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch).toHaveBeenNthCalledWith(
      1,
      'https://etraffic.dgt.es/estaticosEtraffic/Iconografia/pictogramas/P31I.png',
      {signal: expect.any(AbortSignal)},
    );
  });

  it('rejects invalid pictogram codes before fetching', async () => {
    const response = await GET(new Request('https://example.com/api/image?icons=../secret'));

    expect(response.status).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });
});
