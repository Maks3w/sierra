'use client';

import Image from 'next/image';
import {useCallback, useEffect, useMemo, useState} from 'react';
import CardTitle from '@/components/CardTitle';
import ImageFreshness from '@/components/ImageFreshness';
import {useUnavailableResource} from '@/components/UnavailableResources';
import type {WeatherImageFreshness} from '@/lib/weather/weatherFreshness';
import type {Weather} from '@/types/Places';

interface WeatherImageCardViewProps {
  weather: Weather;
  placeName: string;
  imageUrl: string;
  isProxy?: boolean;
  freshness?: WeatherImageFreshness;
}

export default function WeatherImageCardView({weather, placeName, imageUrl, isProxy = false, freshness}: WeatherImageCardViewProps) {
  const [unavailable, setUnavailable] = useState(false);
  const reportUnavailable = useUnavailableResource(
    `${placeName}:${weather.type}:${weather.value}`,
    weather.type,
    'resource',
  );
  const handleLoad = useCallback(() => {
    setUnavailable(false);
  }, []);
  const handleError = useCallback(() => {
    setUnavailable(true);
  }, []);
  const image = useMemo(() => (
    <Image
      src={imageUrl}
      alt={weather.type}
      width={300}
      height={200}
      loading="lazy"
      onLoad={handleLoad}
      onError={handleError}
      unoptimized={isProxy}
    />
  ), [handleError, handleLoad, imageUrl, isProxy, weather.type]);

  const card = useMemo(() => (
    <div className="bg-gray-800 rounded-lg shadow-md overflow-hidden">
      {freshness ? (
        <ImageFreshness
          ageMinutes={freshness.ageMinutes}
          capturedAt={freshness.capturedAt}
          captureSource={freshness.captureSource}
          lastModified={freshness.lastModified}
          classification={freshness.classification}
          uncertaintyReason={freshness.uncertaintyReason}
          ocrReading={freshness.ocrReading}
          ocrTime={freshness.ocrTime}
          freshUntilMinutes={freshness.freshUntilMinutes}
          hideAfterMinutes={freshness.hideAfterMinutes}
          titleCategory="weather"
          title={weather.type}
          initialStatus={freshness.status === 'warning' || freshness.status === 'frozen' ? 'delayed' : freshness.status}
          hiddenReason={
            freshness.status === 'frozen' && freshness.ageMinutes !== null && freshness.ageMinutes <= freshness.freshUntilMinutes
              ? 'La fecha de captura informada por la fuente no es válida.'
              : undefined
          }
          refreshInterval={null}
          delayTime={null}
        >
          <div className="h-full w-full bg-white text-center">{image}</div>
        </ImageFreshness>
      ) : (
        <>
          <CardTitle
            category="weather"
            trailing={
              <span role="status" className="shrink-0 rounded bg-gray-600 px-2 py-1 text-xs font-semibold text-white">
                Verificando…
              </span>
            }
          >
            {weather.type}
          </CardTitle>
          <div className="aspect-w-16 aspect-h-9 relative overflow-hidden">
            <div className="h-full w-full bg-white text-center">{image}</div>
          </div>
        </>
      )}
    </div>
  ), [freshness, image, weather.type]);

  useEffect(() => {
    reportUnavailable(
      unavailable ? `El navegador no pudo descargar o interpretar la imagen de ${weather.type}.` : null,
      card,
    );
  }, [card, reportUnavailable, unavailable, weather.type]);

  return unavailable ? null : card;
}