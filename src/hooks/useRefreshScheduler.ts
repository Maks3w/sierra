'use client';

import {createContext, useContext, useEffect, useRef, useState} from 'react';

export const RefreshScheduleContext = createContext<number | null>(null);

export const useNextRefreshAt = () => useContext(RefreshScheduleContext);

export const useRefreshScheduler = (
  intervalMs: number,
  onRefresh: (scheduledAt: number) => void,
  runImmediately = false,
): number | null => {
  const onRefreshRef = useRef(onRefresh);
  const [nextAttemptAt, setNextAttemptAt] = useState<number | null>(() => (
    Number.isFinite(intervalMs) && intervalMs > 0
      ? Date.now() + (runImmediately ? 0 : intervalMs)
      : null
  ));

  useEffect(() => {
    onRefreshRef.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    if (!Number.isFinite(intervalMs) || intervalMs <= 0) return;

    let nextAt = Date.now() + (runImmediately ? 0 : intervalMs);
    let timer: ReturnType<typeof setTimeout> | null = null;
    const initialStateTimer = setTimeout(() => setNextAttemptAt(nextAt), 0);

    const clearTimer = () => {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    };

    const schedule = () => {
      clearTimer();
      if (document.visibilityState === 'hidden') return;
      timer = setTimeout(runIfDue, Math.max(0, nextAt - Date.now()));
    };

    const runIfDue = () => {
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now < nextAt) {
        schedule();
        return;
      }

      const scheduledAt = nextAt;
      nextAt = now + intervalMs;
      setNextAttemptAt(nextAt);
      try {
        onRefreshRef.current(scheduledAt);
      } finally {
        schedule();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        clearTimer();
        return;
      }
      runIfDue();
    };

    schedule();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      clearTimer();
      clearTimeout(initialStateTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [intervalMs, runImmediately]);

  return Number.isFinite(intervalMs) && intervalMs > 0 ? nextAttemptAt : null;
};