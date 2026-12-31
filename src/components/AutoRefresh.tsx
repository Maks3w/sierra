'use client';

import {useEffect} from 'react';
import {useRouter} from 'next/navigation';

interface AutoRefreshProps {
  /** Seconds between refreshes while the page is visible. */
  interval: number;
}

export default function AutoRefresh({interval}: AutoRefreshProps) {
  const router = useRouter();

  useEffect(() => {
    let lastRefresh = Date.now();

    const refreshIfDue = () => {
      if (document.visibilityState === 'hidden') return;
      // Timers can fire slightly early, so allow a small margin.
      if (Date.now() - lastRefresh < interval * 1000 - 500) return;
      lastRefresh = Date.now();
      router.refresh();
    };

    const timer = window.setInterval(refreshIfDue, interval * 1000);
    document.addEventListener('visibilitychange', refreshIfDue);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshIfDue);
    };
  }, [interval, router]);

  return null;
}
