'use client';

import type {ReactNode} from 'react';
import {useUnavailableResources} from '@/components/UnavailableResources';

export interface UnavailableItem {
  id: string;
  card: ReactNode;
}

export const UNAVAILABLE_RESOURCES_ID = 'unavailable-resources';

interface UnavailableItemsProps {
  panels?: UnavailableItem[];
  cameras?: UnavailableItem[];
  resources?: UnavailableItem[];
}

export default function UnavailableItems({panels = [], cameras = [], resources = []}: UnavailableItemsProps) {
  const dynamicItems = useUnavailableResources();
  const dynamicCameras = dynamicItems.filter(({category}) => category === 'camera');
  const dynamicWeather = dynamicItems.filter(({category}) => category === 'weather');
  const dynamicTransport = dynamicItems.filter(({category}) => category === 'transport');
  const dynamicResources = dynamicItems.filter(({category}) => category === 'resource');
  const allCameras = [...cameras, ...dynamicCameras];
  const otherResources = [...resources, ...dynamicResources];
  const allResources = [...otherResources, ...dynamicWeather, ...dynamicTransport];
  const items = [...panels, ...allCameras, ...allResources];
  if (items.length === 0) return null;

  return (
    <details id={UNAVAILABLE_RESOURCES_ID} className="mb-8 rounded-lg bg-gray-800 text-sm text-gray-300">
      <summary className="cursor-pointer px-4 py-3">Recursos no disponibles</summary>
      <div className="grid grid-cols-1 gap-4 px-4 pb-4 md:grid-cols-3 xl:grid-cols-4">
        {items.map(({id, card}) => (
          <div key={id}>{card}</div>
        ))}
      </div>
    </details>
  );
}
