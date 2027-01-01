import {describe, expect, it} from 'vitest';
import {
  dynamicImageResources,
  getImageResourceConfig,
  getImageResourceUrl,
  imageProviders,
  imageResources,
  resolveImagePipelineConfig,
  validateImagePipelineConfig,
  validateImageResourceReferences,
  default as places,
} from './imagePipelineConfig';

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
        ocrProfileId: null,
      }},
      [],
    )).toThrow('Unknown image provider');

    expect(() => validateImagePipelineConfig(
      imageProviders,
      {
        first: {url: 'https://images.example/camera.jpg', providerId: 'dgt', ocrProfileId: 'camera'},
        second: {url: 'https://images.example/camera.jpg', providerId: 'dgt', ocrProfileId: 'camera'},
      },
      [],
    )).toThrow('Duplicate canonical image URL');
  });

  it('rejects invalid URLs and missing provider OCR profiles', () => {
    expect(() => validateImagePipelineConfig(
      imageProviders,
      {'insecure.resource': {
        url: 'http://images.example/camera.jpg',
        providerId: 'dgt',
        ocrProfileId: 'camera',
      }},
      [],
    )).toThrow('Invalid canonical image URL');

    expect(() => validateImagePipelineConfig(
      imageProviders,
      {'invalid.profile': {
        url: 'https://images.example/camera.jpg',
        providerId: 'dgt',
        ocrProfileId: 'unknown',
      }},
      [],
    )).toThrow('Unknown OCR profile');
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
        ocrProfileId: 'camera',
      }],
    )).toThrow('Invalid origin for dynamic image resource');
  });

  it('rejects providers with missing mandatory settings instead of applying defaults', () => {
    const missingImageLimit = {
      ...imageProviders,
      dgt: {...imageProviders.dgt, maxImageBytes: undefined as unknown as number},
    };
    expect(() => validateImagePipelineConfig(missingImageLimit, {}, []))
      .toThrow('Invalid maximum image size for image provider: dgt');

    const missingTimeZone = {
      ...imageProviders,
      dgt: {
        ...imageProviders.dgt,
        ocr: {
          ...imageProviders.dgt.ocr,
          profiles: {
            camera: {
              ...imageProviders.dgt.ocr.profiles.camera,
              timeZone: undefined as unknown as string,
            },
          },
        },
      },
    };
    expect(() => validateImagePipelineConfig(missingTimeZone, {}, []))
      .toThrow('Invalid OCR configuration for image provider: dgt');
  });

  it('rejects invalid freshness grace and warning limits', () => {
    expect(() => validateImagePipelineConfig(
      {
        ...imageProviders,
        dgt: {...imageProviders.dgt, freshness: {
          ...imageProviders.dgt.freshness,
          refreshGraceMinutes: -1,
        }},
      },
      {},
      [],
    )).toThrow('Invalid timestamp freshness policy for image provider: dgt');

    expect(() => validateImagePipelineConfig(
      {
        ...imageProviders,
        dgt: {...imageProviders.dgt, freshness: {
          ...imageProviders.dgt.freshness,
          refreshIntervalMinutes: 0,
        }},
      },
      {},
      [],
    )).toThrow('Invalid timestamp freshness policy for image provider: dgt');
  });

  it('resolves provider settings and the resource-selected OCR profile', () => {
    expect(resolveImagePipelineConfig(
      new URL('https://meteocercedilla.com/estacion/heatchillcomp.png'),
    )).toMatchObject({
      providerId: 'meteocercedilla',
      extractor: 'ocr',
      ocr: {profileId: 'weather', profile: {timeZone: 'Europe/Madrid'}},
      requestTimeoutMs: 9000,
      maxImageBytes: 10 * 1024 * 1024,
      contentTypeFallback: 'image/jpeg',
      proxy: true,
      headers: {'Referer': 'https://meteocercedilla.com/'},
    });
    expect(resolveImagePipelineConfig(
      new URL('https://valdesqui.es/~cam/parkingnew.jpg'),
    )).toMatchObject({
      extractor: 'ocr',
      ocr: {profileId: 'camera'},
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

  it('opts only DGT and Valdesqui into parallel direct camera loading', () => {
    const dgtUrl = 'https://etraffic.dgt.es/camarasEtraffic/1016.jpg';
    expect(resolveImagePipelineConfig(
      new URL(dgtUrl),
    )).toMatchObject({parallelDirect: true, proxy: false});
    expect(resolveImagePipelineConfig(
      new URL('https://valdesqui.es/~cam/parkingnew.jpg'),
    )).toMatchObject({parallelDirect: true, proxy: false});
    expect(resolveImagePipelineConfig(
      new URL('https://meteocercedilla.com/webcams/webcamoeste.jpg'),
    )).toMatchObject({parallelDirect: false, proxy: true});

    const providersWithoutOptIn = {
      ...imageProviders,
      dgt: {...imageProviders.dgt, parallelDirect: false},
    };
    expect(resolveImagePipelineConfig(new URL(dgtUrl), providersWithoutOptIn))
      .toMatchObject({parallelDirect: false, proxy: false});

    const headeredUrl = 'https://etraffic.dgt.es/camarasEtraffic/with-header.jpg';
    const headeredResources = {
      ...imageResources,
      'dgt.headered-test': {
        url: headeredUrl,
        providerId: 'dgt',
        ocrProfileId: 'camera',
        headers: {Referer: 'https://etraffic.dgt.es/'},
      },
    };
    expect(resolveImagePipelineConfig(
      new URL(headeredUrl),
      imageProviders,
      headeredResources,
      dynamicImageResources,
    )).toMatchObject({
      parallelDirect: false,
      proxy: false,
      headers: {Referer: 'https://etraffic.dgt.es/'},
    });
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

  it('resolves all OCR behavior from the selected provider profile', () => {
    const url = 'https://images.example/weather.png';
    const providers = {
      ...imageProviders,
      meteosierra: {
        ...imageProviders.meteosierra,
        freshness: {
          maxAgeMs: 2 * 60 * 1000,
          maxFutureSkewMs: imageProviders.meteosierra.freshness.maxFutureSkewMs,
          veryOldThresholdMs: imageProviders.meteosierra.freshness.veryOldThresholdMs,
          refreshIntervalMinutes: 15,
          providerDelayMinutes: 10,
          refreshGraceMinutes: 15,
          warningUntilMinutes: 180,
        },
        contentTypeFallback: null,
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
          ocrProfileId: 'weather',
          headers: {Referer: 'https://images.example/weather/'},
        },
      },
      [],
    );

    expect(settings).toMatchObject({
      ocr: {profileId: 'weather', profile: {timeZone: 'UTC'}},
      freshness: {
        maxAgeMs: 2 * 60 * 1000,
        refreshIntervalMinutes: 15,
        providerDelayMinutes: 10,
        refreshGraceMinutes: 15,
        warningUntilMinutes: 180,
      },
      contentTypeFallback: null,
      headers: {Referer: 'https://images.example/weather/'},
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
      ocrProfileId: 'weather',
    } as const;

    expect(resolveImagePipelineConfig(
      new URL(additionalResource.url),
      imageProviders,
      {...imageResources, 'test.new-weather-banner': additionalResource},
      [],
    )).toMatchObject({
      providerId: 'meteosierra',
      extractor: 'ocr',
      ocr: {profileId: 'weather'},
    });
  });
});