'use client';

import Image from 'next/image';
import {useCallback, useEffect, useMemo, useState} from 'react';
import CardTitle from '@/components/CardTitle';
import ImageFreshness from '@/components/ImageFreshness';
import {useUnavailableResource} from '@/components/UnavailableResources';
import type {WeatherImageFreshness} from '@/lib/weather/weatherFreshness';
import {useNextRefreshAt} from '@/hooks/useRefreshScheduler';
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
  const [elapsedState, setElapsedState] = useState({checkedAt: freshness?.checkedAt, minutes: 0});
  const checkedAt = freshness?.checkedAt;
  const scheduledNextAttemptAt = useNextRefreshAt();
  useEffect(() => {
    if (checkedAt === undefined) return;

    const interval = setInterval(() => setElapsedState((current) => ({
      checkedAt,
      minutes: (current.checkedAt === checkedAt ? current.minutes : 0) + 1,
    })), 60_000);
    return () => clearInterval(interval);
  }, [checkedAt]);
  const elapsedMinutes = elapsedState.checkedAt === checkedAt ? elapsedState.minutes : 0;
  const currentAgeMinutes = freshness?.ageMinutes === null || freshness?.ageMinutes === undefined
    ? null
    : freshness.ageMinutes + elapsedMinutes;
  const graceExpired = currentAgeMinutes !== null
    && freshness !== undefined
    && currentAgeMinutes > freshness.freshUntilMinutes;
  const nextAttemptAt = freshness
    ? scheduledNextAttemptAt ?? freshness.checkedAt + freshness.refreshIntervalMinutes * 60_000
    : undefined;
  const lastAttemptResult = freshness?.status === 'unknown'
    ? 'Fecha de captura sin verificar'
    : freshness?.status === 'warning'
      ? 'Comprobación completada: captura desfasada dentro del aviso'
      : freshness?.status === 'frozen'
        ? 'Comprobación completada: captura antigua'
        : 'Comprobación completada: captura en plazo';
  const reportUnavailable = useUnavailableResource(
    `${placeName}:${weather.type}:${weather.value}`,
    weather.type,
    'weather',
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
          refreshInterval={freshness.refreshIntervalMinutes}
          delayTime={freshness.providerDelayMinutes}
          refreshGraceMinutes={freshness.refreshGraceMinutes}
          lastAttemptAt={freshness.checkedAt}
          lastAttemptResult={lastAttemptResult}
          nextAttemptAt={nextAttemptAt}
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
  ), [freshness, image, lastAttemptResult, nextAttemptAt, weather.type]);

  useEffect(() => {
    reportUnavailable(
      unavailable
        ? `El navegador no pudo descargar o interpretar la imagen de ${weather.type}.`
        : graceExpired ? `El reporte meteorológico de ${weather.type} ha excedido el tiempo de gracia.` : null,
      card,
    );
  }, [card, graceExpired, reportUnavailable, unavailable, weather.type]);

  return unavailable ? null : card;
}