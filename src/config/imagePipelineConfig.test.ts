import {describe, expect, it} from 'vitest';
import {
  dynamicImageResources,
  getImageResourceConfig,
  getImageResourceUrl,
  imagePipelineDefaults,
  imageProviders,
  imageResources,
  resolveImagePipelineConfig,
  validateImagePipelineConfig,
  validateImageResourceReferences,
} from './imagePipelineConfig';
import places from './placesConfig';

describe('image pipeline configuration', () => {
  it('validates the configured provider and resource catalog', () => {
    expect(() => validateImagePipelineConfig(
      imageProviders,
      imageResources,
      dynamicImageResources,
    )).not.toThrow();
    expect(() => validateImageResourceReferences(
      places,
      imageResources,
      dynamicImageResources,
    )).not.toThrow();
  });

  it('derives place image URLs from resource IDs and inherits provider policies', () => {
    for (const place of places) {
      for (const webcam of place.webcams) {
        expect(webcam.url).toBe(getImageResourceUrl(webcam.imageResourceId!));
      }
      for (const weather of place.weather) {
        if (weather.imageResourceId) {
          expect(weather.value).toBe(getImageResourceUrl(weather.imageResourceId));
        }
      }
    }

    expect(getImageResourceConfig('meteocercedilla.weather-temperature')).toMatchObject({
      proxy: true,
      headers: {'Referer': 'https://meteocercedilla.com/'},
    });
    expect(getImageResourceConfig('meteosierra.puerto-webcam')).toMatchObject({
      proxy: true,
      headers: {'Referer': 'https://meteosierra.com/webcams/puerto-de-navacerrada/'},
    });
    expect(() => getImageResourceUrl('unknown-resource')).toThrow('Unknown image resource ID');
  });

  it('rejects place references that do not resolve exactly once', () => {
    const invalidPlaces = places.map((place) => place.name === 'Cotos'
      ? {
        ...place,
        webcams: place.webcams.map((webcam, index) => index === 0
          ? {...webcam, imageResourceId: 'missing-resource'}
          : webcam),
      }
      : place);

    expect(() => validateImageResourceReferences(
      invalidPlaces,
      imageResources,
      dynamicImageResources,
    )).toThrow('Image resource ID must resolve exactly once: missing-resource');
  });

  it('rejects unknown providers and duplicate canonical resource URLs', () => {
    expect(() => validateImagePipelineConfig(
      imageProviders,
      {'missing.provider': {
        url: 'https://images.example/camera.jpg',
        providerId: 'missing',
      }},
      [],
    )).toThrow('Unknown image provider');

    expect(() => validateImagePipelineConfig(
      imageProviders,
      {
        first: {url: 'https://images.example/camera.jpg', providerId: 'dgt'},
        second: {url: 'https://images.example/camera.jpg', providerId: 'dgt'},
      },
      [],
    )).toThrow('Duplicate canonical image URL');
  });

  it('rejects invalid URLs and missing timestamp profiles', () => {
    expect(() => validateImagePipelineConfig(
      imageProviders,
      {'insecure.resource': {
        url: 'http://images.example/camera.jpg',
        providerId: 'dgt',
      }},
      [],
    )).toThrow('Invalid canonical image URL');

    expect(() => validateImagePipelineConfig(
      {...imageProviders, invalid: {extractor: 'ocr', timestampProfile: 'unknown'}},
      {},
      [],
    )).toThrow('Unknown timestamp profile');
  });

  it('rejects non-finite limits and stateful dynamic path patterns', () => {
    expect(() => validateImagePipelineConfig(
      {
        ...imageProviders,
        dgt: {...imageProviders.dgt, requestTimeoutMs: Number.POSITIVE_INFINITY},
      },
      {},
      [],
    )).toThrow('Invalid request timeout');

    expect(() => validateImagePipelineConfig(
      imageProviders,
      {},
      [{
        id: 'stateful-path',
        origin: 'https://images.example',
        pathname: /^\/camera\.jpg$/g,
        providerId: 'dgt',
      }],
    )).toThrow('Invalid origin for dynamic image resource');
  });

  it('rejects invalid freshness grace and warning limits', () => {
    expect(() => validateImagePipelineConfig(
      {
        ...imageProviders,
        dgt: {...imageProviders.dgt, freshness: {refreshGraceMinutes: -1}},
      },
      {},
      [],
    )).toThrow('Invalid timestamp freshness policy for image provider: dgt');

    expect(() => validateImagePipelineConfig(
      {
        ...imageProviders,
        dgt: {...imageProviders.dgt, freshness: {refreshIntervalMinutes: 0}},
      },
      {},
      [],
    )).toThrow('Invalid timestamp freshness policy for image provider: dgt');
  });

  it('resolves provider defaults with resource-specific overrides', () => {
    expect(resolveImagePipelineConfig(
      new URL('https://meteocercedilla.com/estacion/heatchillcomp.png'),
    )).toMatchObject({
      providerId: 'meteocercedilla',
      extractor: 'ocr',
      timestampProfile: 'meteocercedilla_weather_bottom',
      requestTimeoutMs: imagePipelineDefaults.requestTimeoutMs,
      maxImageBytes: imagePipelineDefaults.maxImageBytes,
      contentTypeFallback: 'image/jpeg',
      proxy: true,
      headers: {'Referer': 'https://meteocercedilla.com/'},
    });
    expect(resolveImagePipelineConfig(
      new URL('https://valdesqui.es/~cam/parkingnew.jpg'),
    )).toMatchObject({
      extractor: 'ocr',
      timestampProfile: 'valdesqui_top_timestamp',
      unavailableImageHashes: ['269cbb82a50db6f39e013f09dca3a9396499e57b18f3a9e9899d9882409a4f60'],
    });
    expect(resolveImagePipelineConfig(
      new URL('https://etraffic.dgt.es/camarasEtraffic/168411.jpg'),
    )).toMatchObject({
      providerId: 'dgt',
      unavailableImageHashes: ['e8703ff5957fa4136be7c39ef1bc8c61d7d2c54a46537791a1fb08467145cdb3'],
    });
    expect(resolveImagePipelineConfig(
      new URL('https://etraffic.dgt.es/camarasEtraffic/92014.jpg'),
    )).toMatchObject({
      providerId: 'dgt',
      unavailableImageHashes: ['e8703ff5957fa4136be7c39ef1bc8c61d7d2c54a46537791a1fb08467145cdb3'],
    });
    expect(resolveImagePipelineConfig(new URL('https://unregistered.example/image.jpg'))).toBeNull();
  });

  it('rejects invalid unavailable image hashes', () => {
    expect(() => validateImagePipelineConfig(
      {
        ...imageProviders,
        dgt: {...imageProviders.dgt, unavailableImageHashes: ['not-a-sha256-hash']},
      },
      imageResources,
      dynamicImageResources,
    )).toThrow('Invalid unavailable image hash for image provider: dgt');
  });

  it('resolves resource-specific timestamp and content type policies', () => {
    const url = 'https://images.example/weather.png';
    const providers = {
      ...imageProviders,
      meteosierra: {
        ...imageProviders.meteosierra,
        freshness: {
          maxAgeMs: 2 * 60 * 1000,
          refreshIntervalMinutes: 15,
          providerDelayMinutes: 10,
          refreshGraceMinutes: 15,
          warningUntilMinutes: 180,
        },
      },
    };
    const settings = resolveImagePipelineConfig(
      new URL(url),
      providers,
      {
        ...imageResources,
        'test.weather': {
          url,
          providerId: 'meteosierra',
          timestampProfile: 'meteosierra_weather_bottom',
          timeZone: 'America/New_York',
          contentTypeFallback: null,
        },
      },
      [],
    );

    expect(settings).toMatchObject({
      timeZone: 'America/New_York',
      freshness: {
        maxAgeMs: 2 * 60 * 1000,
        refreshIntervalMinutes: 15,
        providerDelayMinutes: 10,
        refreshGraceMinutes: 15,
        warningUntilMinutes: 180,
      },
      contentTypeFallback: null,
    });
  });

  it('resolves freshness and refresh settings from the provider configuration', () => {
    expect(resolveImagePipelineConfig(
      new URL('https://meteocercedilla.com/estacion/heatchillcomp.png'),
    )).toMatchObject({
      freshness: {
        refreshIntervalMinutes: 5,
        providerDelayMinutes: 0,
        refreshGraceMinutes: 60,
        warningUntilMinutes: 720,
      },
    });
    expect(resolveImagePipelineConfig(
      new URL('https://meteocercedilla.com/webcams/webcamoeste.jpg'),
    )).toMatchObject({
      freshness: {
        refreshGraceMinutes: 60,
        warningUntilMinutes: 720,
      },
    });
    expect(resolveImagePipelineConfig(
      new URL('https://etraffic.dgt.es/camarasEtraffic/161042.jpg'),
    )).toMatchObject({
      freshness: {
        refreshIntervalMinutes: 5,
        providerDelayMinutes: 10,
        refreshGraceMinutes: 5,
        warningUntilMinutes: null,
      },
    });
  });

  it('supports an additional resource using configured extractors without code changes', () => {
    const additionalResource = {
      url: 'https://images.example/new-weather-banner.png',
      providerId: 'meteosierra',
      timestampProfile: 'meteosierra_weather_bottom',
    } as const;

    expect(resolveImagePipelineConfig(
      new URL(additionalResource.url),
      imageProviders,
      {...imageResources, 'test.new-weather-banner': additionalResource},
      [],
    )).toMatchObject({
      providerId: 'meteosierra',
      extractor: 'ocr',
      timestampProfile: 'meteosierra_weather_bottom',
    });
  });
});