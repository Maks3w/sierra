import {getStopsTimes} from "@/lib/crtm/widgetApi";
import {formatTime} from "@/lib/viewHelpers/dateHelpers";
import type { StopTimes as StopTimesResponse } from "@/lib/crtm/types/Stop";
import TransportTimeoutReporter from '@/components/crtm/TransportTimeoutReporter';

interface StopTimesProps {
  stopId: string;
  title?: string;
  titleCategory?: 'bus' | 'train';
}

async function fetchStopTimes(stopId: string) {
  const stopTimes = await getStopsTimes(stopId);
  const lineStatuses = stopTimes.linesStatus.LineStatus;
  const lineNames = lineStatuses.map((lineStatus) => lineStatus.line.shortDescription);
  const times = stopTimes.times.Time || [];
  return { times, lineNames };
}

function getLastStop(destination: string) {
  const stops = destination.split('-');
  return stops[stops.length - 1];
}

export default async function StopTimes({stopId, title = `Parada ${stopId}`, titleCategory = 'bus'}: StopTimesProps) {
  let times: StopTimesResponse['times']['Time'] = [];
  let lineNames: string[] = [];
  let loadFailed = false;
  let timedOut = false;

  try {
    const stopTimes = await fetchStopTimes(stopId);
    times = stopTimes.times;
    lineNames = stopTimes.lineNames;
  } catch (error) {
    console.error("Failed to fetch stop times:", error);
    loadFailed = true;
    timedOut = error instanceof Error && error.name === 'TimeoutError';
  }

  if (loadFailed) {
    return (
      <>
        {timedOut && (
          <TransportTimeoutReporter
            stopId={stopId}
            title={title}
            titleCategory={titleCategory}
            reason="No se pudieron cargar los horarios de esta parada."
          />
        )}
        <p role="alert">No se pudieron cargar los horarios de esta parada.</p>
      </>
    );
  }

  return (
    <div>
      {times.map((time, index) => (
        <div key={`${stopId}-${index}`}>
          <div>{formatTime(new Date(time.time))} - {time.line.shortDescription} - {getLastStop(time.destination)}</div>
        </div>
      ))}
      {times.length === 0 && (
        <p role="status">
          No hay horarios de paso disponibles en este momento
          {lineNames.length > 0 && ` para la${lineNames.length === 1 ? '' : 's'} línea${lineNames.length === 1 ? '' : 's'} ${lineNames.join(', ')}`}.
        </p>
      )}
    </div>
  );
}
