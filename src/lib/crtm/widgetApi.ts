import {GetStopsInformationResponse, GetStopsTimesResponse, Stop, StopTimes} from "@/lib/crtm/types/Stop";

const TIMEOUT = 9000;

export const getLines = async (codLine: string): Promise<string[]> => {
  // codLine = 8__692___
  const response = await crtmFetch(`https://www.crtm.es/widgets/api/GetLines.php?codLine=${codLine}`);
  return await response.json();
}

export const getLinesInformation = async (codLine: string): Promise<string[]> => {
  // codLine = 8__692___
  const response = await crtmFetch(`https://www.crtm.es/widgets/api/GetLinesInformation.php?activeItinerary=1&codLine=${codLine}`);
  return await response.json();
}

export const getIncidentsAffectations = async (codLine: string): Promise<string[]> => {
  // codLine = 8__692___
  const response = await crtmFetch(`https://www.crtm.es/widgets/api/GetIncidentsAffectations.php?mode=8&codLine=${codLine}`);
  return await response.json();
}

export const getStopsInformation = async (stopId: string): Promise<Stop> => {
  const response = await crtmFetch(`https://www.crtm.es/widgets/api/GetStopsInformation.php?codStop=${stopId}`);
  const payload: GetStopsInformationResponse = await response.json();
  return payload.stops.StopInformation;
}

export const getStopsTimes = async (stopId: string): Promise<StopTimes> => {
  const response = await crtmFetch(`https://www.crtm.es/widgets/api/GetStopsTimes.php?codStop=${stopId}&type=1&orderBy=2&stopTimesByIti=3`);
  const payload: GetStopsTimesResponse = await response.json();
  const {times, linesStatus, ...stopTimes} = payload.stopTimes;
  const stopTimeList = times.Time;
  const lineStatusList = linesStatus.LineStatus;

  return {
    ...stopTimes,
    times: {
      Time: stopTimeList === undefined
        ? []
        : Array.isArray(stopTimeList) ? stopTimeList : [stopTimeList],
    },
    linesStatus: {
      LineStatus: Array.isArray(lineStatusList) ? lineStatusList : [lineStatusList],
    },
  };
}

const crtmFetch = async (url: string) => {
  console.debug('Fetching CRTM API URL:', url);
  return await fetch(url, { signal: AbortSignal.timeout(TIMEOUT) });
}
