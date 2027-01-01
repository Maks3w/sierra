'use client';

import {type ReactNode, useCallback} from 'react';
import {useRouter} from 'next/navigation';
import {RefreshScheduleContext, useRefreshScheduler} from '@/hooks/useRefreshScheduler';

interface AutoRefreshProps {
  /** Seconds between refreshes while the page is visible. */
  interval: number;
  children?: ReactNode;
}

export default function AutoRefresh({interval, children}: AutoRefreshProps) {
  const router = useRouter();
  const refresh = useCallback(() => router.refresh(), [router]);
  const nextAttemptAt = useRefreshScheduler(interval * 1000, refresh);

  return (
    <RefreshScheduleContext.Provider value={nextAttemptAt}>
      {children}
    </RefreshScheduleContext.Provider>
  );
}
