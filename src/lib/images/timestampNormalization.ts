import {imageTimestampDefaults} from '@/config/imagePipelineConfig';

interface LocalDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const getTimeZoneOffset = (instant: Date, timeZone: string): number | null => {
  const offset = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    timeZoneName: 'longOffset',
  }).formatToParts(instant)
    .find(({type}) => type === 'timeZoneName')
    ?.value.match(/^GMT(?:(\+|-)(\d{1,2})(?::(\d{2}))?)?$/);

  if (!offset) return null;

  const hours = Number(offset[2] ?? 0);
  const minutes = Number(offset[3] ?? 0);
  const direction = offset[1] === '-' ? -1 : 1;
  return direction * (hours * 60 + minutes) * 60 * 1000;
};

export const getLocalDateParts = (instant: Date, timeZone: string): LocalDateParts | null => {
  const dateParts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const getPart = (type: keyof LocalDateParts) => (
    Number(dateParts.find((part) => part.type === type)?.value)
  );
  const parts: LocalDateParts = {
    year: getPart('year'),
    month: getPart('month'),
    day: getPart('day'),
    hour: getPart('hour'),
    minute: getPart('minute'),
    second: getPart('second'),
  };

  return Object.values(parts).every(Number.isFinite) ? parts : null;
};

export const getValidLocalTimestamps = (
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timeZone: string,
): Date[] => {
  const wallClock = Date.UTC(year, month - 1, day, hour, minute, second);
  const wallClockDate = new Date(wallClock);

  if (
    wallClockDate.getUTCFullYear() !== year ||
    wallClockDate.getUTCMonth() !== month - 1 ||
    wallClockDate.getUTCDate() !== day ||
    wallClockDate.getUTCHours() !== hour ||
    wallClockDate.getUTCMinutes() !== minute ||
    wallClockDate.getUTCSeconds() !== second
  ) {
    return [];
  }

  const initialOffset = getTimeZoneOffset(wallClockDate, timeZone);
  if (initialOffset === null) return [];

  const firstEstimate = new Date(wallClock - initialOffset);
  const offsets = [
    initialOffset,
    getTimeZoneOffset(firstEstimate, timeZone),
    getTimeZoneOffset(new Date(firstEstimate.getTime() - 3 * 60 * 60 * 1000), timeZone),
    getTimeZoneOffset(new Date(firstEstimate.getTime() + 3 * 60 * 60 * 1000), timeZone),
  ].filter((offset): offset is number => offset !== null);
  return [...new Set(offsets)]
    .map((offset) => new Date(wallClock - offset))
    .filter((timestamp) => {
      const localParts = getLocalDateParts(timestamp, timeZone);
      return localParts?.year === year &&
        localParts.month === month &&
        localParts.day === day &&
        localParts.hour === hour &&
        localParts.minute === minute &&
        localParts.second === second;
    })
    .sort((a, b) => a.getTime() - b.getTime());
};

const makeTimestamp = (
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timeZone: string,
): Date | null => (
  getValidLocalTimestamps(year, month, day, hour, minute, second, timeZone).at(-1) ?? null
);

const ISO_TIMESTAMP = /(?<!\d)(\d{4})\s*(?:[-/]\s*)?(\d{2})\s*(?:[-/]\s*)?(\d{2})\s+(\d{1,2})\s*:?\s*(\d{2})(?:\s*:?\s*(\d{2}))?(?![\d:])/;
const OCR_DMY_TIMESTAMP_WITH_NOISY_SEPARATOR = /(?<!\d)(\d{2})\d(\d{2})\s*[-/]\s*(\d{4})\s+(\d{1,2})\s*:?\s*(\d{2})(?:\s*:?\s*(\d{2}))?(?![\d:])/;
const DMY_TIMESTAMP = /(?<!\d)(\d{2})\s*(?:[/-]\s*)?(\d{2})\s*(?:[/-]\s*)?2?(\d{4})\s+(\d{1,2})\s*:?\s*(\d{2})(?:\s*:?\s*(\d{2}))?(?![\d:])/;
export const CAMERA_TIME_ONLY_PATTERN = /(?<!\d)(\d{1,2})\s*:\s*(\d{2})(?:\s*:\s*(\d{2}))?(?![\d:])/;

const hasAmbiguousTrailingDigits = (
  text: string,
  match: RegExpMatchArray,
  second: string | undefined,
): boolean => {
  if (match.index === undefined) return false;
  const trailing = text.slice(match.index + match[0].length);
  if (!/^\s+\d/.test(trailing)) return false;
  if (second === undefined) return true;
  return new RegExp(`\\s+${second}$`).test(match[0]);
};

export const parseCameraTimestamp = (
  text: string,
  timeZone: string = imageTimestampDefaults.timeZone,
): Date | null => {
  const isoMatch = text.match(ISO_TIMESTAMP);
  if (isoMatch) {
    const [, year, month, day, hour, minute, rawSecond] = isoMatch;
    if (!hasAmbiguousTrailingDigits(text, isoMatch, rawSecond)) {
      const second = rawSecond ?? '0';
      const timestamp = makeTimestamp(
        Number(year),
        Number(month),
        Number(day),
        Number(hour),
        Number(minute),
        Number(second) <= 59 ? Number(second) : 0,
        timeZone,
      );
      if (timestamp) return timestamp;
    }
  }

  const noisyDmyMatch = text.match(OCR_DMY_TIMESTAMP_WITH_NOISY_SEPARATOR);
  if (noisyDmyMatch) {
    const [, day, month, year, hour, minute, rawSecond] = noisyDmyMatch;
    if (!hasAmbiguousTrailingDigits(text, noisyDmyMatch, rawSecond)) {
      const second = rawSecond ?? '0';
      const timestamp = makeTimestamp(
        Number(year),
        Number(month),
        Number(day),
        Number(hour),
        Number(minute),
        Number(second) <= 59 ? Number(second) : 0,
        timeZone,
      );
      if (timestamp) return timestamp;
    }
  }

  const dmyMatch = text.match(DMY_TIMESTAMP);
  if (!dmyMatch) return null;

  const [, day, month, year, hour, minute, rawSecond] = dmyMatch;
  if (hasAmbiguousTrailingDigits(text, dmyMatch, rawSecond)) return null;
  const second = rawSecond ?? '0';
  return makeTimestamp(
    Number(year),
    Number(month),
    Number(day),
    Number(hour),
    Number(minute),
    Number(second) <= 59 ? Number(second) : 0,
    timeZone,
  );
};

export const parseCameraTimeOnlyTimestamp = (
  text: string,
  timeZone: string = imageTimestampDefaults.timeZone,
  now = new Date(),
): Date | null => {
  const match = text.match(CAMERA_TIME_ONLY_PATTERN);
  if (!match) return null;

  const [, hour, minute, second = '0'] = match;
  const dateParts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const getPart = (type: 'year' | 'month' | 'day') => (
    Number(dateParts.find((part) => part.type === type)?.value)
  );
  const year = getPart('year');
  const month = getPart('month');
  const day = getPart('day');
  if (![year, month, day].every(Number.isFinite)) return null;

  const localDate = Date.UTC(year, month - 1, day);
  const candidates = [-1, 0, 1]
    .map((dayOffset) => {
      const candidateDate = new Date(localDate + dayOffset * 24 * 60 * 60 * 1000);
      return makeTimestamp(
        candidateDate.getUTCFullYear(),
        candidateDate.getUTCMonth() + 1,
        candidateDate.getUTCDate(),
        Number(hour),
        Number(minute),
        Number(second),
        timeZone,
      );
    })
    .filter((candidate): candidate is Date => candidate !== null);

  return candidates.reduce<Date | null>((closest, candidate) => (
    closest === null ||
    Math.abs(candidate.getTime() - now.getTime()) < Math.abs(closest.getTime() - now.getTime())
      ? candidate
      : closest
  ), null);
};

export const isUnavailablePlaceholderText = (text: string, phrase: string): boolean => {
  const normalize = (value: string) => value.normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
  const normalizedPhrase = normalize(phrase);
  return normalizedPhrase.length > 0 && normalize(text).includes(normalizedPhrase);
};

export const boundOcrReading = (reading: string): string => reading.trim().slice(0, 120);