import {describe, expect, it} from 'vitest';
import {extractLastModifiedTimestamp} from './lastModifiedTimestampExtractor';

describe('Last-Modified timestamp extraction', () => {
  it('parses valid HTTP dates as assessed timestamps', () => {
    expect(extractLastModifiedTimestamp('Wed, 31 Dec 2026 15:20:00 GMT')).toEqual({
      timestamp: Date.parse('2026-12-31T15:20:00.000Z'),
      source: 'last-modified',
      classification: 'assessed',
      uncertaintyReason: null,
      ocrReading: null,
    });
  });

  it('returns no timestamp for missing or invalid headers', () => {
    expect(extractLastModifiedTimestamp()).toBeNull();
    expect(extractLastModifiedTimestamp('not a date')).toBeNull();
  });
});