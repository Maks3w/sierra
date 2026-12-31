import {act, render, screen} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import WebcamAge from './WebcamAge';

describe('WebcamAge', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('updates the displayed age every minute', () => {
    render(<WebcamAge ageMinutes={4}/>);

    expect(screen.getByText('Imagen capturada hace 4 min')).toBeTruthy();

    act(() => vi.advanceTimersByTime(60_000));

    expect(screen.getByText('Imagen capturada hace 5 min')).toBeTruthy();
  });

  it('uses a sub-minute label and reports unknown ages', () => {
    const {rerender} = render(<WebcamAge ageMinutes={0}/>);
    expect(screen.getByText('Imagen capturada hace menos de 1 min')).toBeTruthy();

    rerender(<WebcamAge ageMinutes={null}/>);
    expect(screen.getByText('Antigüedad no disponible')).toBeTruthy();
  });
});
