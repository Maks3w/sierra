import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {createHash} from 'node:crypto';
import {imageProviders} from '@/config/imagePipelineConfig';

const {
  createWorkerMock,
  getCacheMock,
  recognizeMock,
  runtimeCacheEntries,
  runtimeCacheGetMock,
  runtimeCacheSetMock,
  sharpMock,
} = vi.hoisted(() => {
  const runtimeCacheEntries = new Map<string, unknown>();
  const runtimeCacheGetMock = vi.fn(async (key: string) => runtimeCacheEntries.get(key) ?? null);
  const runtimeCacheSetMock = vi.fn(async (
    key: string,
    value: unknown,
    _options?: {name?: string; tags?: string[]; ttl?: number},
  ) => {
    runtimeCacheEntries.set(key, value);
  });
  const getCacheMock = vi.fn(() => ({get: runtimeCacheGetMock, set: runtimeCacheSetMock}));

  return {
    createWorkerMock: vi.fn(),
    getCacheMock,
    recognizeMock: vi.fn(),
    runtimeCacheEntries,
    runtimeCacheGetMock,
    runtimeCacheSetMock,
    sharpMock: vi.fn(),
  };
});

vi.mock('@vercel/functions', () => ({getCache: getCacheMock}));

vi.mock('sharp', () => ({default: sharpMock}));
vi.mock('tesseract.js', () => ({
  createWorker: createWorkerMock,
  PSM: {SINGLE_LINE: 7, SINGLE_WORD: 8, SINGLE_BLOCK: 6, SPARSE_TEXT: 11},
}));

import {
  getCameraAgeMinutes,
  getCameraFreshness,
  getCameraTimestampInfoForImage,
} from './cameraTimestamp';

const pipeline = {
  metadata: vi.fn(),
  extract: vi.fn(),
  resize: vi.fn(),
  grayscale: vi.fn(),
  normalize: vi.fn(),
  threshold: vi.fn(),
  negate: vi.fn(),
  png: vi.fn(),
  toBuffer: vi.fn(),
};

const worker = {
  setParameters: vi.fn(),
  recognize: recognizeMock,
};

const dgtUrl = (id: string) => `https://etraffic.dgt.es/camarasEtraffic/${id}.jpg`;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-31T15:30:00.000Z'));
  vi.clearAllMocks();
  vi.stubEnv('VERCEL', '0');
  runtimeCacheEntries.clear();
  runtimeCacheGetMock.mockReset().mockResolvedValue(null);
  runtimeCacheSetMock.mockReset().mockResolvedValue(undefined);
  getCacheMock.mockReset().mockReturnValue({get: runtimeCacheGetMock, set: runtimeCacheSetMock});
  pipeline.metadata.mockResolvedValue({width: 200, height: 100});
  pipeline.extract.mockReturnValue(pipeline);
  pipeline.resize.mockReturnValue(pipeline);
  pipeline.grayscale.mockReturnValue(pipeline);
  pipeline.normalize.mockReturnValue(pipeline);
  pipeline.threshold.mockReturnValue(pipeline);
  pipeline.negate.mockReturnValue(pipeline);
  pipeline.png.mockReturnValue(pipeline);
  pipeline.toBuffer.mockResolvedValue(Buffer.from('processed image'));
  sharpMock.mockReturnValue(pipeline);
  createWorkerMock.mockResolvedValue(worker);
  recognizeMock.mockResolvedValue({data: {text: '31/12/2026 16:20:00'}});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('camera timestamps for exact image bytes', () => {
  it('marks a year-only OCR discrepancy as uncertain without correcting the reading', async () => {
    recognizeMock.mockResolvedValue({data: {text: '31/12/2020 16:20:00'}});

    const result = await getCameraTimestampInfoForImage(
      dgtUrl('92003'),
      Buffer.from('year misread image'),
    );

    expect(result).toMatchObject({
      timestamp: Date.parse('2020-12-31T15:20:00.000Z'),
      source: 'ocr',
      classification: 'uncertain',
      uncertaintyReason: 'single-component',
      ocrReading: '31/12/2020 16:20:00',
    });
  });

  it('assesses OCR against the explicitly supplied capture time', async () => {
    vi.setSystemTime(new Date('2028-12-31T15:30:00.000Z'));

    const result = await getCameraTimestampInfoForImage(
      dgtUrl('92030'),
      Buffer.from('fixed evaluation time'),
      undefined,
      new Date('2026-12-31T15:30:00.000Z'),
    );

    expect(result).toMatchObject({
      timestamp: Date.parse('2026-12-31T15:20:00.000Z'),
      classification: 'assessed',
      uncertaintyReason: null,
    });
  });

  it('assesses the selected OCR group even when another group is future-dated', async () => {
    let recognitionIndex = 0;
    recognizeMock.mockImplementation(async () => {
      recognitionIndex += 1;
      return {
        data: {
          text: recognitionIndex <= 5
            ? '31/12/2026 16:20:00'
            : '01/01/2027 16:20:00',
        },
      };
    });

    const result = await getCameraTimestampInfoForImage(
      dgtUrl('92004'),
      Buffer.from('conflicting OCR image'),
    );

    expect(result).toMatchObject({
      timestamp: Date.parse('2026-12-31T15:20:00.000Z'),
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: '31/12/2026 16:20:00',
    });
  });

  it('groups timestamp readings within one minute as one capture', async () => {
    let recognitionIndex = 0;
    recognizeMock.mockImplementation(async () => {
      recognitionIndex += 1;
      return {
        data: {
          text: recognitionIndex <= 5
            ? '31/12/2026 16:20:00'
            : '31/12/2026 16:21:00',
        },
      };
    });

    const result = await getCameraTimestampInfoForImage(
      dgtUrl('92008'),
      Buffer.from('same capture variants'),
    );

    expect(result).toMatchObject({
      timestamp: Date.parse('2026-12-31T15:20:00.000Z'),
      classification: 'assessed',
      uncertaintyReason: null,
    });
  });

  it('marks a 07:30 reading uncertain when one hour substitution matches 17:30', async () => {
    recognizeMock.mockResolvedValue({data: {text: '31/12/2026 07:30:00'}});
    vi.setSystemTime(new Date('2026-12-31T16:43:00.000Z'));

    const result = await getCameraTimestampInfoForImage(
      dgtUrl('92009'),
      Buffer.from('hour digit misread'),
    );

    expect(result).toMatchObject({
      timestamp: Date.parse('2026-12-31T06:30:00.000Z'),
      classification: 'uncertain',
      uncertaintyReason: 'single-component',
      ocrReading: '31/12/2026 07:30:00',
    });
  });

  it('detects a year mismatch across the local new-year boundary', async () => {
    recognizeMock.mockResolvedValue({data: {text: '01/01/2026 00:30:00'}});
    vi.setSystemTime(new Date('2026-12-31T23:40:00.000Z'));

    const result = await getCameraTimestampInfoForImage(
      dgtUrl('92012'),
      Buffer.from('new year OCR mismatch'),
    );

    expect(result).toMatchObject({
      timestamp: Date.parse('2025-12-31T23:30:00.000Z'),
      classification: 'uncertain',
      uncertaintyReason: 'single-component',
    });
  });

  it('compares local dates correctly across the spring daylight-saving change', async () => {
    recognizeMock.mockResolvedValue({data: {text: '28/03/2026 03:15:00'}});
    vi.setSystemTime(new Date('2026-03-29T01:15:00.000Z'));

    const result = await getCameraTimestampInfoForImage(
      dgtUrl('92013'),
      Buffer.from('DST boundary OCR mismatch'),
    );

    expect(result).toMatchObject({
      timestamp: Date.parse('2026-03-28T02:15:00.000Z'),
      classification: 'uncertain',
      uncertaintyReason: 'single-component',
    });
  });

  it('checks both valid instants during the repeated autumn hour', async () => {
    recognizeMock.mockResolvedValue({data: {text: '25/10/2026 01:30:00'}});
    vi.setSystemTime(new Date('2026-10-25T00:30:00.000Z'));

    const result = await getCameraTimestampInfoForImage(
      dgtUrl('92016'),
      Buffer.from('repeated DST hour OCR mismatch'),
    );

    expect(result).toMatchObject({
      timestamp: Date.parse('2026-10-24T23:30:00.000Z'),
      classification: 'uncertain',
      uncertaintyReason: 'single-component',
    });
  });

  it('keeps an older reading assessed when no single component makes it current', async () => {
    recognizeMock.mockResolvedValue({data: {text: '30/10/2026 16:20:00'}});

    const result = await getCameraTimestampInfoForImage(
      dgtUrl('92010'),
      Buffer.from('older but distinct date'),
    );

    expect(result).toMatchObject({
      timestamp: Date.parse('2026-10-30T15:20:00.000Z'),
      classification: 'assessed',
      uncertaintyReason: null,
    });
  });

  it('prefers a complete date over time-only OCR candidates', async () => {
    let recognitionIndex = 0;
    recognizeMock.mockImplementation(async () => {
      recognitionIndex += 1;
      return {
        data: {
          text: recognitionIndex === 1
            ? '17:30:12'
            : '31/12/2026 16:20:00',
        },
      };
    });

    const result = await getCameraTimestampInfoForImage(
      'https://meteosierra.com/cams/telegrafo/webcam.jpg',
      Buffer.from('complete date and clock'),
    );

    expect(result).toMatchObject({
      timestamp: Date.parse('2026-12-31T15:20:00.000Z'),
      source: 'ocr',
      classification: 'assessed',
    });
  });

  it('does not fall back to a time-only reading when a complete date is invalidly future-dated', async () => {
    let recognitionIndex = 0;
    recognizeMock.mockImplementation(async () => {
      recognitionIndex += 1;
      return {
        data: {
          text: recognitionIndex === 1
            ? '01/01/2027 17:30:00'
            : '17:30:00',
        },
      };
    });

    const result = await getCameraTimestampInfoForImage(
      'https://meteosierra.com/cams/telegrafo/webcam.jpg',
      Buffer.from('future full date and time-only variants'),
    );

    expect(result).toBeNull();
  });

  it('does not run full-frame or placeholder OCR fallbacks for DGT images', async () => {
    recognizeMock.mockResolvedValue({data: {text: ''}});

    const result = await getCameraTimestampInfoForImage(
      dgtUrl('92014'),
      Buffer.from('DGT image without a timestamp'),
    );

    expect(result).toBeNull();
    expect(recognizeMock).toHaveBeenCalledTimes(9);
  });

  it('detects a Valdesqui provider placeholder hash across its camera resources before OCR', async () => {
    const image = Buffer.from('test Valdesqui placeholder image');
    const provider = imageProviders.valdesqui as {
      unavailableImageHashes?: readonly string[];
    };
    const originalHashes = provider.unavailableImageHashes;
    Object.assign(provider, {
      unavailableImageHashes: [
        ...(originalHashes ?? []),
        createHash('sha256').update(image).digest('hex'),
      ],
    });

    try {
      const result = await getCameraTimestampInfoForImage(
        'https://valdesqui.es/~cam/parkingnew.jpg',
        image,
      );

      expect(result).toMatchObject({
        timestamp: null,
        source: null,
        classification: 'assessed',
        uncertaintyReason: null,
        ocrReading: null,
        outOfService: true,
      });
      expect(sharpMock).not.toHaveBeenCalled();
      expect(recognizeMock).not.toHaveBeenCalled();
    } finally {
      Object.assign(provider, {unavailableImageHashes: originalHashes});
    }
  });

  it('detects a DGT placeholder by its provider image hash before OCR', async () => {
    const image = Buffer.from('test DGT placeholder image');
    const provider = imageProviders.dgt as {unavailableImageHashes?: readonly string[]};
    const originalHashes = provider.unavailableImageHashes;
    Object.assign(provider, {
      unavailableImageHashes: [
        ...(originalHashes ?? []),
        createHash('sha256').update(image).digest('hex'),
      ],
    });

    try {
      const result = await getCameraTimestampInfoForImage(dgtUrl('92014'), image);

      expect(result).toMatchObject({
        timestamp: null,
        source: null,
        classification: 'assessed',
        uncertaintyReason: null,
        ocrReading: null,
        outOfService: true,
      });
      expect(sharpMock).not.toHaveBeenCalled();
      expect(recognizeMock).not.toHaveBeenCalled();
    } finally {
      Object.assign(provider, {unavailableImageHashes: originalHashes});
    }
  });

  it('continues timestamp OCR when Valdesqui image bytes do not match the placeholder hash', async () => {
    const result = await getCameraTimestampInfoForImage(
      'https://valdesqui.es/~cam/estadiumnew.jpg',
      Buffer.from('a different Valdesqui camera image'),
    );

    expect(result?.outOfService).not.toBe(true);
    expect(sharpMock).toHaveBeenCalled();
    expect(recognizeMock).toHaveBeenCalled();
  });

  it('keeps a time-only OCR reading unverified without inferring a capture date', async () => {
    recognizeMock.mockResolvedValue({data: {text: '17:30:12'}});

    const result = await getCameraTimestampInfoForImage(
      'https://meteosierra.com/cams/telegrafo/webcam.jpg',
      Buffer.from('time-only image'),
    );

    expect(result).toMatchObject({
      timestamp: null,
      source: 'ocr-time-only',
      classification: 'uncertain',
      uncertaintyReason: 'time-only',
      ocrTime: '17:30:12',
      ocrReading: '17:30:12',
    });
  });

  it('classifies a matching but very old date as uncertain', async () => {
    recognizeMock.mockResolvedValue({data: {text: '01/03/2020 11:30:00'}});

    const result = await getCameraTimestampInfoForImage(
      dgtUrl('92005'),
      Buffer.from('very old image'),
    );

    expect(result).toMatchObject({
      classification: 'uncertain',
      uncertaintyReason: 'very-old',
      timestamp: Date.parse('2020-03-01T10:30:00.000Z'),
    });
  });

  it('reevaluates cached OCR when time passes without repeating recognition', async () => {
    recognizeMock.mockResolvedValue({data: {text: '31/12/2026 16:20:00'}});
    vi.setSystemTime(new Date('2026-12-31T16:19:00.000Z'));
    const url = dgtUrl('92006');
    const image = Buffer.from('same image over time');

    const firstResult = await getCameraTimestampInfoForImage(url, image);
    const recognitionCount = recognizeMock.mock.calls.length;
    vi.setSystemTime(new Date(Date.now() + 2 * 60_000));
    const laterResult = await getCameraTimestampInfoForImage(url, image);

    expect(firstResult?.classification).toBe('assessed');
    expect(laterResult).toMatchObject({
      classification: 'uncertain',
      uncertaintyReason: 'single-component',
    });
    expect(recognizeMock).toHaveBeenCalledTimes(recognitionCount);
  });

  it('passes uncertain OCR through freshness without calculating an age', async () => {
    recognizeMock.mockResolvedValue({data: {text: '31/12/2020 16:20:00'}});
    const url = dgtUrl('92011');
    const fetchMock = vi.fn().mockImplementation(() => new Response(
      Buffer.from('uncertain snapshot bytes'),
      {headers: {'content-type': 'image/jpeg'}},
    ));
    vi.stubGlobal('fetch', fetchMock);

    const freshness = await getCameraFreshness(url);
    const ageMinutes = await getCameraAgeMinutes(url);

    expect(freshness).toMatchObject({
      ageMinutes: null,
      capturedAt: Date.parse('2020-12-31T15:20:00.000Z'),
      classification: 'uncertain',
      uncertaintyReason: 'single-component',
      ocrReading: '31/12/2020 16:20:00',
    });
    expect(ageMinutes).toBeNull();
  });

  it('reuses OCR for the same bytes and profile but misses when bytes or profile change', async () => {
    const firstImage = Buffer.from('first image');

    const firstResult = await getCameraTimestampInfoForImage(dgtUrl('92001'), firstImage);
    const firstRecognitionCount = recognizeMock.mock.calls.length;
    const repeatedResult = await getCameraTimestampInfoForImage(dgtUrl('92042'), firstImage);

    expect(repeatedResult).toEqual(firstResult);
    expect(recognizeMock).toHaveBeenCalledTimes(firstRecognitionCount);

    await getCameraTimestampInfoForImage(dgtUrl('92001'), Buffer.from('changed image'));
    const changedBytesRecognitionCount = recognizeMock.mock.calls.length;
    expect(changedBytesRecognitionCount).toBeGreaterThan(firstRecognitionCount);

    const cameraProfileUrl = 'https://meteocercedilla.com/webcams/webcamoeste.jpg';
    const weatherProfileUrl = 'https://meteocercedilla.com/estacion/heatchillcomp.png';
    await getCameraTimestampInfoForImage(
      cameraProfileUrl,
      firstImage,
    );
    const cameraProfileRecognitionCount = recognizeMock.mock.calls.length;
    expect(cameraProfileRecognitionCount).toBeGreaterThan(changedBytesRecognitionCount);

    await getCameraTimestampInfoForImage(weatherProfileUrl, firstImage);
    expect(recognizeMock.mock.calls.length).toBeGreaterThan(cameraProfileRecognitionCount);
  });

  it('deduplicates concurrent recognition requests for identical bytes and profile', async () => {
    const image = Buffer.from('concurrent identical image');
    const [firstResult, secondResult] = await Promise.all([
      getCameraTimestampInfoForImage(dgtUrl('92043'), image),
      getCameraTimestampInfoForImage(dgtUrl('92044'), image),
    ]);

    expect(secondResult).toEqual(firstResult);
    expect(recognizeMock).toHaveBeenCalledTimes(9);
  });

  it('expires local OCR results after their configured TTL', async () => {
    const url = dgtUrl('92045');
    const image = Buffer.from('expiring local result');
    const ttlMs = imageProviders.dgt.ocr!.cacheTtlMs;

    await getCameraTimestampInfoForImage(url, image);
    const firstRecognitionCount = recognizeMock.mock.calls.length;
    vi.advanceTimersByTime(ttlMs + 1);
    await getCameraTimestampInfoForImage(url, image);

    expect(recognizeMock.mock.calls.length).toBeGreaterThan(firstRecognitionCount);
    expect(getCacheMock).not.toHaveBeenCalled();
  });

  it('reads and writes small OCR recognitions through Runtime Cache on Vercel', async () => {
    vi.stubEnv('VERCEL', '1');
    const image = Buffer.from('runtime-cache stored image');

    await getCameraTimestampInfoForImage(dgtUrl('92046'), image);

    expect(getCacheMock).toHaveBeenCalledWith({namespace: 'navacerrada:camera-ocr:v1'});
    expect(runtimeCacheGetMock).toHaveBeenCalledOnce();
    expect(runtimeCacheSetMock).toHaveBeenCalledOnce();
    expect(runtimeCacheSetMock.mock.calls[0][0]).toMatch(/^dgt:[a-f\d]{64}:[a-f\d]{64}$/);
    expect(runtimeCacheSetMock.mock.calls[0][1]).toMatchObject({
      completeCandidates: expect.arrayContaining([
        expect.objectContaining({reading: '31/12/2026 16:20:00'}),
      ]),
      timeOnlyCandidates: [],
    });
    expect(runtimeCacheSetMock.mock.calls[0][2]).toEqual({ttl: 300});
  });

  it('uses a valid Runtime Cache hit without running OCR', async () => {
    vi.stubEnv('VERCEL', '1');
    runtimeCacheGetMock.mockResolvedValueOnce({
      completeCandidates: [{
        timestamp: Date.parse('2026-12-31T15:20:00.000Z'),
        reading: '31/12/2026 16:20:00',
      }],
      timeOnlyCandidates: [],
    });

    const result = await getCameraTimestampInfoForImage(
      dgtUrl('92047'),
      Buffer.from('runtime-cache hit image'),
    );

    expect(result).toMatchObject({
      timestamp: Date.parse('2026-12-31T15:20:00.000Z'),
      classification: 'assessed',
      source: 'ocr',
    });
    expect(sharpMock).not.toHaveBeenCalled();
    expect(recognizeMock).not.toHaveBeenCalled();
    expect(runtimeCacheSetMock).not.toHaveBeenCalled();
  });

  it('treats malformed Runtime Cache entries as misses', async () => {
    vi.stubEnv('VERCEL', '1');
    runtimeCacheGetMock.mockResolvedValueOnce({completeCandidates: 'invalid'});

    const result = await getCameraTimestampInfoForImage(
      dgtUrl('92049'),
      Buffer.from('malformed runtime-cache image'),
    );

    expect(result).toMatchObject({classification: 'assessed', source: 'ocr'});
    expect(recognizeMock).toHaveBeenCalled();
    expect(runtimeCacheSetMock).toHaveBeenCalledOnce();
  });

  it('continues OCR when a Runtime Cache read does not resolve', async () => {
    vi.stubEnv('VERCEL', '1');
    runtimeCacheGetMock.mockImplementationOnce(() => new Promise<null>(() => {}));

    const resultPromise = getCameraTimestampInfoForImage(
      dgtUrl('92050'),
      Buffer.from('runtime-cache timeout image'),
    );
    await vi.advanceTimersByTimeAsync(200);
    const result = await resultPromise;

    expect(result).toMatchObject({classification: 'assessed', source: 'ocr'});
    expect(recognizeMock).toHaveBeenCalled();
  });

  it('continues OCR when Runtime Cache reads and writes fail', async () => {
    vi.stubEnv('VERCEL', '1');
    runtimeCacheGetMock.mockRejectedValueOnce(new Error('cache read unavailable'));
    runtimeCacheSetMock.mockRejectedValueOnce(new Error('cache quota exhausted'));

    const result = await getCameraTimestampInfoForImage(
      dgtUrl('92048'),
      Buffer.from('runtime-cache failure image'),
    );

    expect(result).toMatchObject({classification: 'assessed', source: 'ocr'});
    expect(recognizeMock).toHaveBeenCalled();
    expect(runtimeCacheSetMock).toHaveBeenCalledOnce();
  });

  it('does not cache OCR failures', async () => {
    recognizeMock.mockResolvedValue({data: {text: ''}});
    const url = dgtUrl('92002');
    const image = Buffer.from('unreadable image');

    expect(await getCameraTimestampInfoForImage(url, image)).toBeNull();
    const firstRecognitionCount = recognizeMock.mock.calls.length;
    expect(await getCameraTimestampInfoForImage(url, image)).toBeNull();

    expect(recognizeMock.mock.calls.length).toBeGreaterThan(firstRecognitionCount);
  });

  it('retains Last-Modified when OCR cannot recognize a capture date', async () => {
    recognizeMock.mockResolvedValue({data: {text: ''}});
    const lastModified = 'Wed, 31 Dec 2026 15:20:00 GMT';

    await expect(getCameraTimestampInfoForImage(
      dgtUrl('92044'),
      Buffer.from('image with only HTTP timestamp'),
      lastModified,
    )).resolves.toMatchObject({
      timestamp: null,
      source: null,
      lastModified,
    });
  });

  it('applies targetHeight, optional normalize, and negate per preprocessing pass', async () => {
    recognizeMock.mockResolvedValue({data: {text: 'COTA 1800 - 2026-12-31 16:20:00'}});

    const result = await getCameraTimestampInfoForImage(
      'https://valdesqui.es/~cam/cota1800new.jpg',
      Buffer.from('valdesqui pass options'),
    );

    expect(result).toMatchObject({
      timestamp: Date.parse('2026-12-31T15:20:00.000Z'),
      classification: 'assessed',
    });
    expect(pipeline.resize).toHaveBeenCalledWith({height: 100});
    expect(pipeline.threshold).toHaveBeenCalledWith(215);
    expect(pipeline.threshold).toHaveBeenCalledWith(150);
    expect(pipeline.normalize).toHaveBeenCalledTimes(1);
    expect(pipeline.negate).toHaveBeenCalledTimes(2);
  });

  it('ignores impossible far-future OCR outliers when a plausible reading exists', async () => {
    let recognitionIndex = 0;
    recognizeMock.mockImplementation(async () => {
      recognitionIndex += 1;
      return {
        data: {
          text: recognitionIndex === 2
            ? '31-12-2084 16:20:00'
            : '31-12-2026 16:20:00',
        },
      };
    });

    const result = await getCameraTimestampInfoForImage(
      dgtUrl('92040'),
      Buffer.from('far future outlier image'),
    );

    expect(result).toMatchObject({
      timestamp: Date.parse('2026-12-31T15:20:00.000Z'),
      source: 'ocr',
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: '31-12-2026 16:20:00',
    });
  });

  it('still rejects the image when only a far-future OCR reading is found', async () => {
    recognizeMock.mockResolvedValue({data: {text: '31-12-2084 16:20:00'}});

    const result = await getCameraTimestampInfoForImage(
      dgtUrl('92041'),
      Buffer.from('only far future reading'),
    );

    expect(result).toBeNull();
  });
});