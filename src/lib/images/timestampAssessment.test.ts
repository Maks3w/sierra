import {describe, expect, it} from 'vitest';
import {imageProviders} from '@/config/imagePipelineConfig';
import {assessTimestampRecognition} from './timestampAssessment';
import type {TimestampRecognition} from './timestampTypes';

const NOW = new Date('2026-12-31T15:30:00.000Z');
const freshness = imageProviders.dgt.freshness;

describe('timestamp assessment', () => {
  it('assesses a complete OCR reading in its configured timezone', () => {
    const recognition: TimestampRecognition = {
      completeCandidates: [{
        timestamp: Date.parse('2026-12-31T15:20:00.000Z'),
        reading: '31/12/2026 16:20:00',
      }],
      timeOnlyCandidates: [],
    };

    expect(assessTimestampRecognition(recognition, NOW, 'Europe/Madrid', freshness)).toMatchObject({
      timestamp: Date.parse('2026-12-31T15:20:00.000Z'),
      source: 'ocr',
      classification: 'assessed',
      uncertaintyReason: null,
    });
  });

  it('keeps time-only readings uncertain and preserves out-of-service results', () => {
    expect(assessTimestampRecognition({
      completeCandidates: [],
      timeOnlyCandidates: [{time: '16:20:00', reading: '16:20:00'}],
    }, NOW, 'Europe/Madrid', freshness)).toMatchObject({
      timestamp: null,
      source: 'ocr-time-only',
      classification: 'uncertain',
      uncertaintyReason: 'time-only',
    });

    expect(assessTimestampRecognition({
      completeCandidates: [],
      timeOnlyCandidates: [],
      outOfService: true,
    }, NOW, 'Europe/Madrid', freshness)).toMatchObject({
      timestamp: null,
      outOfService: true,
      classification: 'assessed',
    });
  });

  it('assesses the selected OCR group even when other groups disagree', () => {
    const recognition: TimestampRecognition = {
      completeCandidates: [
        {timestamp: NOW.getTime() - 10 * 60_000, reading: '16:20'},
        {timestamp: NOW.getTime() - 10 * 60_000, reading: '16:20'},
        {timestamp: NOW.getTime() - 40 * 60_000, reading: '15:50'},
      ],
      timeOnlyCandidates: [],
    };

    expect(assessTimestampRecognition(recognition, NOW, 'Europe/Madrid', freshness)).toMatchObject({
      timestamp: NOW.getTime() - 10 * 60_000,
      classification: 'assessed',
      uncertaintyReason: null,
    });
  });
});