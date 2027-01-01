'use client';

import Link from 'next/link';
import {type ReactNode, useEffect, useId, useState} from 'react';
import CardTitle from '@/components/CardTitle';
import type {
  ImageTimestampClassification,
  ImageTimestampSource,
  ImageTimestampUncertaintyReason,
} from '@/lib/images/timestampTypes';
import type {CameraRefreshAttempt, CameraRefreshAttemptResult} from '@/types/Places';

type FreshnessStatus = 'fresh' | 'delayed' | 'hidden' | 'unknown' | 'uncertain' | 'unavailable';

interface ImageFreshnessProps {
  ageMinutes: number | null;
  capturedAt?: number | null;
  captureSource?: ImageTimestampSource | null;
  lastModified?: string | null;
  classification?: ImageTimestampClassification;
  uncertaintyReason?: ImageTimestampUncertaintyReason | null;
  ocrReading?: string | null;
  ocrTime?: string | null;
  freshUntilMinutes: number;
  hideAfterMinutes: number;
  title: ReactNode;
  titleCategory: 'camera' | 'weather';
  children: ReactNode;
  href?: string;
  linkLabel?: string;
  prefetch?: boolean;
  refreshInterval?: number | null;
  delayTime?: number | null;
  refreshGraceMinutes?: number | null;
  refreshAttempt?: CameraRefreshAttempt | null;
  lastAttemptAt?: number | null;
  lastAttemptResult?: string;
  nextAttemptAt?: number | null;
  hiddenReason?: string;
  forceUnavailable?: boolean;
  outOfService?: boolean;
  initialStatus?: FreshnessStatus;
  verificationStatus?: 'verifying' | 'ready' | 'error';
}

const getStatus = (
  ageMinutes: number | null,
  freshUntilMinutes: number,
  hideAfterMinutes: number,
): FreshnessStatus => {
  if (ageMinutes === null) return 'unknown';
  if (ageMinutes >= hideAfterMinutes) return 'delayed';
  return ageMinutes > freshUntilMinutes ? 'delayed' : 'fresh';
};

const getCaptureDateDetail = (
  capturedAt: number | null,
  source: ImageTimestampSource | null,
): ReactNode => {
  if (capturedAt === null) return 'No disponible';

  const date = new Date(capturedAt);
  const formattedDate = new Intl.DateTimeFormat('es-ES', {
    dateStyle: 'medium',
    timeStyle: 'medium',
    timeZone: 'Europe/Madrid',
  }).format(date);
  const dateTime = date.toISOString();

  return (
    <>
      <time dateTime={dateTime}>{formattedDate}</time>
      {source === 'ocr'
        ? ' (OCR)'
        : source === 'last-modified'
          ? ' (encabezado Last-Modified)'
          : ''}
    </>
  );
};

const formatLastModified = (value: string): string => {
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return value;

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(timestamp);
  const getPart = (type: string) => parts.find((part) => part.type === type)?.value;
  const day = getPart('day');
  const month = getPart('month');
  const year = getPart('year');
  const hour = getPart('hour');
  const minute = getPart('minute');
  const second = getPart('second');

  return day && month && year && hour && minute && second
    ? `${day}/${month}/${year} ${hour}:${minute}:${second}`
    : value;
};

const formatDateTime = (timestamp: number): ReactNode => {
  const date = new Date(timestamp);
  return (
    <time dateTime={date.toISOString()}>
      {new Intl.DateTimeFormat('es-ES', {
        dateStyle: 'medium',
        timeStyle: 'medium',
        timeZone: 'Europe/Madrid',
      }).format(date)}
    </time>
  );
};

const formatRefreshAttemptResult = (result: CameraRefreshAttemptResult, error?: string): string => {
  switch (result) {
    case 'pending': return 'En curso';
    case 'checked': return 'Fecha de captura comprobada';
    case 'newer': return 'Captura más reciente';
    case 'unchanged': return 'La captura no ha cambiado';
    case 'older': return 'La fecha de captura es anterior';
    case 'unverified': return 'Fecha de captura sin verificar';
    case 'out-of-service': return 'La cámara indica que está fuera de servicio';
    case 'error': return error ? `Error: ${error}` : 'Error al actualizar';
  }
};

const getAttemptDelay = (attempt: CameraRefreshAttempt): string => {
  const delayMinutes = Math.floor(Math.max(0, attempt.startedAt - attempt.scheduledAt) / 60_000);
  return delayMinutes === 0
    ? 'En hora (menos de 1 min de retraso)'
    : `${delayMinutes} min tarde`;
};

export default function ImageFreshness(props: ImageFreshnessProps) {
  return <FreshnessTicker {...props}/>;
}

function FreshnessTicker({
  ageMinutes,
  capturedAt = null,
  captureSource = null,
  lastModified = null,
  classification = 'assessed',
  uncertaintyReason = null,
  ocrReading = null,
  ocrTime = null,
  freshUntilMinutes,
  hideAfterMinutes,
  title,
  titleCategory,
  children,
  href,
  linkLabel,
  prefetch = true,
  refreshInterval,
  delayTime,
  refreshGraceMinutes,
  refreshAttempt = null,
  lastAttemptAt = null,
  lastAttemptResult,
  nextAttemptAt,
  hiddenReason,
  forceUnavailable = false,
  outOfService = false,
  initialStatus,
  verificationStatus,
}: ImageFreshnessProps) {
  const tickKey = `${verificationStatus ?? ''}:${ageMinutes ?? 'unknown'}:${capturedAt ?? 'unknown'}:${initialStatus ?? ''}`;
  const [tickState, setTickState] = useState({key: tickKey, ticks: 0});
  const minuteTicks = tickState.key === tickKey ? tickState.ticks : 0;
  const [detailsOpen, setDetailsOpen] = useState(false);
  const detailsId = useId();
  const timestampIsCurrent = verificationStatus === undefined || verificationStatus === 'ready';
  const isUncertain = timestampIsCurrent && classification === 'uncertain';
  const displayedAgeMinutes = timestampIsCurrent && !isUncertain ? ageMinutes : null;
  const displayedCapturedAt = timestampIsCurrent ? capturedAt : null;
  const displayedCaptureSource = timestampIsCurrent ? captureSource : null;
  const displayedOcrReading = timestampIsCurrent ? ocrReading : null;
  const displayedOcrTime = timestampIsCurrent ? ocrTime : null;
  const displayedReading = displayedOcrReading ?? displayedOcrTime;

  useEffect(() => {
    if (displayedAgeMinutes === null) return;

    const interval = setInterval(() => {
      setTickState((current) => ({
        key: tickKey,
        ticks: (current.key === tickKey ? current.ticks : 0) + 1,
      }));
    }, 60_000);

    return () => clearInterval(interval);
  }, [displayedAgeMinutes, tickKey]);

  const elapsedMinutes = displayedAgeMinutes === null ? null : displayedAgeMinutes + minuteTicks;
  const status: FreshnessStatus = forceUnavailable
    ? 'hidden'
    : outOfService
      ? 'unavailable'
      : verificationStatus === 'verifying'
        ? 'unknown'
        : isUncertain
          ? uncertaintyReason === 'time-only' ? 'unknown' : 'uncertain'
          : minuteTicks === 0 && initialStatus
            ? initialStatus
            : getStatus(elapsedMinutes, freshUntilMinutes, hideAfterMinutes);
  const isConflict = isUncertain && uncertaintyReason === 'conflicting-readings';
  const statusLabel = status === 'unavailable'
    ? 'No disponible'
    : status === 'fresh'
      ? 'En plazo'
      : status === 'delayed'
        ? 'Antigua'
        : status === 'uncertain'
          ? isConflict ? 'Dudosa' : 'Pos. antigua'
          : status === 'unknown'
            ? verificationStatus === 'verifying' ? 'Verificando…' : 'Sin verificar'
            : 'Sin servicio';
  const statusColor = status === 'fresh'
    ? 'bg-emerald-700'
    : status === 'hidden' || status === 'unavailable'
      ? 'bg-rose-700'
      : status === 'unknown'
        ? 'bg-gray-600'
        : 'bg-amber-700';
  const unavailableReason = hiddenReason ?? (
    elapsedMinutes === null
      ? 'No se pudo comprobar la fecha de captura.'
      : `La última captura tiene ${elapsedMinutes} min y supera el límite de antigüedad.`
  );
  const captureDateDetail = getCaptureDateDetail(
    displayedCapturedAt,
    displayedCaptureSource,
  );
  const image = (
    <div className="aspect-w-16 aspect-h-9 relative overflow-hidden">
      <div hidden={status === 'hidden'}>{children}</div>
      {status === 'hidden' && (
        <div
          role="status"
          className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-gray-900 px-4 text-center text-white"
        >
          <strong>Imagen no disponible</strong>
          <span className="text-sm text-gray-300">Motivo: {unavailableReason}</span>
          <span className="text-sm text-gray-300">Última captura: {captureDateDetail}</span>
        </div>
      )}
    </div>
  );

  const titleBar = (
    <CardTitle
      category={titleCategory}
      trailing={
        <button
          type="button"
          aria-expanded={detailsOpen}
          aria-controls={detailsId}
          aria-label={status === 'uncertain'
            ? isConflict
              ? 'Dudosa. Lecturas OCR en conflicto. Consultar detalles.'
              : 'Pos. antigua. Posiblemente desactualizada. Consultar detalles.'
            : undefined}
          onClick={() => setDetailsOpen((open) => !open)}
          className={`shrink-0 rounded px-2 py-1 text-xs font-semibold text-white hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${statusColor}`}
        >
          {statusLabel}
          <span aria-hidden="true" className="ml-1">{detailsOpen ? '↑' : '↓'}</span>
        </button>
      }
    >
      {title}
    </CardTitle>
  );

  return (
    <div>
      {titleBar}
      <div
        id={detailsId}
        hidden={!detailsOpen}
        className="border-b border-gray-700 px-4 py-2 text-sm text-gray-300"
      >
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          {isUncertain ? (
            <>
              <dt>Estado</dt>
              <dd>
                {uncertaintyReason === 'time-only'
                  ? 'Sin verificar'
                  : isConflict
                    ? 'Lecturas OCR en conflicto'
                    : 'Posiblemente desactualizada'}
              </dd>
              <dt>Lectura OCR</dt>
              <dd>
                {displayedReading
                  ? `${displayedReading} (OCR)`
                  : 'No disponible'}
              </dd>
              <dt>Antigüedad</dt>
              <dd>Antigüedad no verificada</dd>
            </>
          ) : (
            <>
              <dt>Fecha de captura</dt>
              <dd>{captureDateDetail}</dd>
              <dt>Antigüedad</dt>
              <dd>
                {elapsedMinutes === null
                  ? 'No disponible'
                  : `Hace ${elapsedMinutes === 0 ? 'menos de 1' : elapsedMinutes} min`}
              </dd>
            </>
          )}
          {lastModified && (
            <>
              <dt>Last-Modified</dt>
              <dd>{formatLastModified(lastModified)}</dd>
            </>
          )}
          {refreshInterval !== undefined && (
            <>
              <dt>Cadencia</dt>
              <dd>{refreshInterval === null ? 'No disponible' : `Cada ${refreshInterval} min`}</dd>
            </>
          )}
          {delayTime !== undefined && (
            <>
              <dt>Retraso del proveedor</dt>
              <dd>{delayTime === null ? 'No disponible' : `${delayTime} min estimados`}</dd>
            </>
          )}
          {refreshGraceMinutes !== undefined && (
            <>
              <dt>Gracia del proveedor</dt>
              <dd>{refreshGraceMinutes === null ? 'No disponible' : `${refreshGraceMinutes} min`}</dd>
            </>
          )}
          {titleCategory === 'camera' && (
            <>
              <dt>Último intento</dt>
              <dd>
                {refreshAttempt
                  ? formatDateTime(refreshAttempt.startedAt)
                  : 'Todavía no se ha intentado'}
              </dd>
              <dt>Resultado</dt>
              <dd>
                {refreshAttempt
                  ? formatRefreshAttemptResult(refreshAttempt.result, refreshAttempt.error)
                  : 'Sin intentos registrados'}
              </dd>
              {refreshAttempt && (
                <>
                  <dt>Desfase del temporizador</dt>
                  <dd>{getAttemptDelay(refreshAttempt)}</dd>
                </>
              )}
            </>
          )}
          {titleCategory === 'weather' && (
            <>
              <dt>Último intento</dt>
              <dd>{lastAttemptAt === null ? 'Todavía no se ha intentado' : formatDateTime(lastAttemptAt)}</dd>
              <dt>Resultado</dt>
              <dd>{lastAttemptResult ?? 'Sin verificar'}</dd>
            </>
          )}
          {nextAttemptAt !== undefined && (
            <>
              <dt>Próximo intento</dt>
              <dd>{nextAttemptAt === null ? 'No programado' : formatDateTime(nextAttemptAt)}</dd>
            </>
          )}
        </dl>
      </div>
      {href ? (
        <Link
          href={href}
          aria-label={linkLabel}
          aria-disabled={status === 'hidden'}
          tabIndex={status === 'hidden' ? -1 : undefined}
          prefetch={prefetch}
          className={`block ${status === 'hidden' ? 'pointer-events-none' : ''}`}
        >
          {image}
        </Link>
      ) : image}
    </div>
  );
}
