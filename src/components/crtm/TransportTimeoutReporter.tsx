'use client';

import {useEffect, useMemo} from 'react';
import CardTitle from '@/components/CardTitle';
import {useUnavailableResource} from '@/components/UnavailableResources';

interface TransportTimeoutReporterProps {
  stopId: string;
  title: string;
  titleCategory: 'bus' | 'train';
  reason: string;
}

export default function TransportTimeoutReporter({stopId, title, titleCategory, reason}: TransportTimeoutReporterProps) {
  const reportUnavailable = useUnavailableResource(`transport:${stopId}`, title, 'transport');
  const card = useMemo(() => (
    <div className="bg-gray-800 rounded-lg shadow-md overflow-hidden">
      <CardTitle category={titleCategory}>{title}</CardTitle>
      <div className="aspect-w-16 aspect-h-9 relative p-4 text-left">
        <p>{reason}</p>
      </div>
    </div>
  ), [reason, title, titleCategory]);

  useEffect(() => {
    reportUnavailable(reason, card);
  }, [card, reason, reportUnavailable]);

  return null;
}