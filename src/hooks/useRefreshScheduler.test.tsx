import {act, render, screen} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {useRefreshScheduler} from './useRefreshScheduler';

const START = Date.parse('2023-01-01T00:00:00.000Z');

const SchedulerHarness = ({onRefresh, intervalMs = 5_000}: {
  onRefresh: (scheduledAt: number) => void;
  intervalMs?: number;
}) => {
  const nextAttemptAt = useRefreshScheduler(intervalMs, onRefresh);
  return <output data-testid="next-attempt">{nextAttemptAt ?? 'pending'}</output>;
};

describe('useRefreshScheduler', () => {
  let visibilityDescriptor: PropertyDescriptor | undefined;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(START);
    visibilityDescriptor = Object.getOwnPropertyDescriptor(document, 'visibilityState');
    Object.defineProperty(document, 'visibilityState', {configurable: true, value: 'visible'});
  });

  afterEach(() => {
    if (visibilityDescriptor) {
      Object.defineProperty(document, 'visibilityState', visibilityDescriptor);
    } else {
      Reflect.deleteProperty(document, 'visibilityState');
    }
    vi.useRealTimers();
  });

  it('reports the scheduled time and advances the next attempt after each run', () => {
    const onRefresh = vi.fn();
    render(<SchedulerHarness onRefresh={onRefresh}/>);

    expect(screen.getByTestId('next-attempt').textContent).toBe(String(START + 5_000));
    act(() => vi.advanceTimersByTime(4_999));
    expect(onRefresh).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(1));
    expect(onRefresh).toHaveBeenCalledExactlyOnceWith(START + 5_000);
    expect(screen.getByTestId('next-attempt').textContent).toBe(String(START + 10_000));
  });

  it('runs an overdue attempt as soon as the tab becomes visible', () => {
    const onRefresh = vi.fn();
    render(<SchedulerHarness onRefresh={onRefresh}/>);

    Object.defineProperty(document, 'visibilityState', {configurable: true, value: 'hidden'});
    act(() => vi.advanceTimersByTime(10_000));
    expect(onRefresh).not.toHaveBeenCalled();

    Object.defineProperty(document, 'visibilityState', {configurable: true, value: 'visible'});
    act(() => document.dispatchEvent(new Event('visibilitychange')));

    expect(onRefresh).toHaveBeenCalledExactlyOnceWith(START + 5_000);
    expect(screen.getByTestId('next-attempt').textContent).toBe(String(Date.now() + 5_000));
  });
});