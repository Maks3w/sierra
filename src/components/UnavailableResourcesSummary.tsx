'use client';

import {useUnavailableResources} from '@/components/UnavailableResources';

interface UnavailableResourcesSummaryProps {
  additionalCount?: number;
}

export default function UnavailableResourcesSummary({additionalCount = 0}: UnavailableResourcesSummaryProps) {
  const count = useUnavailableResources().length + additionalCount;
  if (count === 0) return null;

  return (
    <span role="status" aria-live="polite" className="rounded-full bg-amber-950 px-2 py-1 text-sm font-medium text-amber-200">
      {count} {count === 1 ? 'recurso no disponible' : 'recursos no disponibles'}
    </span>
  );
}