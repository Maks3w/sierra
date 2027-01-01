import {
  imageTimestampDefaults,
  type ImageTimestampFreshness,
} from '@/config/imagePipelineConfig';
import {getLocalDateParts, getValidLocalTimestamps} from './timestampNormalization';
import type {
  ImageTimestampInfo,
  ImageTimestampUncertaintyReason,
  TimestampCandidate,
  TimestampRecognition,
  TimeOnlyCandidate,
} from './timestampTypes';

export const isImageTimestampRecent = (
  timestamp: Date,
  now = new Date(),
  freshness: ImageTimestampFreshness = imageTimestampDefaults.freshness,
): boolean => {
  const age = now.getTime() - timestamp.getTime();
  return age < freshness.maxAgeMs && age >= -freshness.maxFutureSkewMs;
};

export const isCameraTimestampRecent = isImageTimestampRecent;

const hasSingleComponentCorrection = (
  timestamp: Date,
  now: Date,
  timeZone: string,
  freshness: ImageTimestampFreshness,
): boolean => {
  const timestampParts = getLocalDateParts(timestamp, timeZone);
  if (!timestampParts) return false;

  const windowStart = now.getTime() - freshness.maxAgeMs;
  const windowEnd = now.getTime() + freshness.maxFutureSkewMs;
  const components: (keyof typeof timestampParts)[] = [
    'year',
    'month',
    'day',
    'hour',
    'minute',
    'second',
  ];
  const plausibleValues = Object.fromEntries(
    components.map((component) => [component, new Set<number>()]),
  ) as Record<keyof typeof timestampParts, Set<number>>;

  for (let instant = windowStart; instant <= windowEnd; instant += 60_000) {
    const parts = getLocalDateParts(new Date(instant), timeZone);
    if (parts) {
      for (const component of components) plausibleValues[component].add(parts[component]);
    }
  }
  const endParts = getLocalDateParts(new Date(windowEnd), timeZone);
  if (endParts) {
    for (const component of components) plausibleValues[component].add(endParts[component]);
  }
  for (let second = 0; second < 60; second += 1) {
    plausibleValues.second.add(second);
  }

  for (const component of components) {
    for (const value of plausibleValues[component]) {
      if (value === timestampParts[component]) continue;
      const correctedParts = {...timestampParts, [component]: value};
      const correctedTimestamps = getValidLocalTimestamps(
        correctedParts.year,
        correctedParts.month,
        correctedParts.day,
        correctedParts.hour,
        correctedParts.minute,
        correctedParts.second,
        timeZone,
      );
      if (correctedTimestamps.some((candidate) => isImageTimestampRecent(candidate, now, freshness))) {
        return true;
      }
    }
  }

  return false;
};

const groupTimestampCandidates = (candidates: TimestampCandidate[]): TimestampCandidate[][] => {
  const groups: TimestampCandidate[][] = [];
  for (const candidate of [...candidates].sort((a, b) => (
    a.timestamp - b.timestamp || a.reading.localeCompare(b.reading)
  ))) {
    const group = groups.at(-1);
    if (group && candidate.timestamp - group[0].timestamp <= 60_000) {
      group.push(candidate);
    } else {
      groups.push([candidate]);
    }
  }
  return groups;
};

const getMostRepeatedCandidate = (candidates: TimestampCandidate[]): TimestampCandidate => {
  const counts = new Map<number, number>();
  for (const candidate of candidates) {
    counts.set(candidate.timestamp, (counts.get(candidate.timestamp) ?? 0) + 1);
  }
  return [...candidates].sort((a, b) => (
    (counts.get(b.timestamp) ?? 0) - (counts.get(a.timestamp) ?? 0) ||
    a.timestamp - b.timestamp ||
    a.reading.localeCompare(b.reading)
  ))[0];
};

const getMostRepeatedTimeOnlyCandidate = (
  candidates: TimeOnlyCandidate[],
): TimeOnlyCandidate => {
  const counts = new Map<string, number>();
  for (const candidate of candidates) {
    counts.set(candidate.time, (counts.get(candidate.time) ?? 0) + 1);
  }
  return [...candidates].sort((a, b) => (
    (counts.get(b.time) ?? 0) - (counts.get(a.time) ?? 0) ||
    a.time.localeCompare(b.time) ||
    a.reading.localeCompare(b.reading)
  ))[0];
};

const getBoundedOcrReading = (reading: string): string => reading.trim().slice(0, 120);

export const assessImageTimestampRecognition = (
  recognition: TimestampRecognition,
  now: Date,
  timeZone: string = imageTimestampDefaults.timeZone,
  freshness: ImageTimestampFreshness = imageTimestampDefaults.freshness,
): ImageTimestampInfo | null => {
  if (recognition.outOfService) {
    return {
      timestamp: null,
      source: null,
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: null,
      outOfService: true,
    };
  }

  if (recognition.completeCandidates.length > 0) {
    const maxPlausibleFutureMs = now.getTime() + freshness.veryOldThresholdMs;
    const plausibleCandidates = recognition.completeCandidates.filter(
      (candidate) => candidate.timestamp <= maxPlausibleFutureMs,
    );
    const candidatesToAssess = plausibleCandidates.length > 0
      ? plausibleCandidates
      : recognition.completeCandidates;
    const groups = groupTimestampCandidates(candidatesToAssess);
    const selectedGroup = [...groups].sort((a, b) => (
      b.length - a.length || a[0].timestamp - b[0].timestamp
    ))[0];
    const selected = getMostRepeatedCandidate(selectedGroup);
    if (
      groups.length === 1 &&
      selected.timestamp > now.getTime() + freshness.maxFutureSkewMs
    ) {
      return null;
    }
    const selectedTimestamp = new Date(selected.timestamp);
    let uncertaintyReason: ImageTimestampUncertaintyReason | null = null;

    if (groups.length > 1) {
      uncertaintyReason = 'conflicting-readings';
    } else if (
      !isImageTimestampRecent(selectedTimestamp, now, freshness) &&
      hasSingleComponentCorrection(selectedTimestamp, now, timeZone, freshness)
    ) {
      uncertaintyReason = 'single-component';
    } else if (
      now.getTime() - selected.timestamp > freshness.veryOldThresholdMs
    ) {
      uncertaintyReason = 'very-old';
    }

    return {
      timestamp: selected.timestamp,
      source: 'ocr',
      classification: uncertaintyReason ? 'uncertain' : 'assessed',
      uncertaintyReason,
      ocrReading: getBoundedOcrReading(selected.reading),
    };
  }

  if (recognition.timeOnlyCandidates.length > 0) {
    const selected = getMostRepeatedTimeOnlyCandidate(recognition.timeOnlyCandidates);
    return {
      timestamp: null,
      source: 'ocr-time-only',
      classification: 'uncertain',
      uncertaintyReason: 'time-only',
      ocrReading: getBoundedOcrReading(selected.reading),
      ocrTime: selected.time,
    };
  }

  return null;
};

export const assessTimestampRecognition = assessImageTimestampRecognition;