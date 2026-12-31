'use client';

import type {ReactNode} from 'react';
import {useUnavailableResources} from '@/components/UnavailableResources';

interface UnavailableItem {
  id: string;
  label: ReactNode;
  reason?: string;
}

interface UnavailableItemsProps {
  panels?: UnavailableItem[];
  cameras?: UnavailableItem[];
  resources?: UnavailableItem[];
}

const pluralize = (count: number, singular: string, plural: string) => (
  `${count} ${count === 1 ? singular : plural}`
);

export default function UnavailableItems({panels = [], cameras = [], resources = []}: UnavailableItemsProps) {
  const dynamicItems = useUnavailableResources();
  const dynamicCameras = dynamicItems.filter(({category}) => category === 'camera');
  const dynamicResources = dynamicItems.filter(({category}) => category === 'resource');
  const allCameras = [...cameras, ...dynamicCameras];
  const allResources = [...resources, ...dynamicResources];
  const items = [...panels, ...allCameras, ...allResources];
  if (items.length === 0) return null;

  const summary = [
    panels.length > 0 && pluralize(panels.length, 'panel sin mensaje', 'paneles sin mensaje'),
    allCameras.length > 0 && pluralize(allCameras.length, 'cámara no disponible', 'cámaras no disponibles'),
    allResources.length > 0 && pluralize(allResources.length, 'recurso no disponible', 'recursos no disponibles'),
  ].filter(Boolean).join(' · ');

  return (
    <details className="mb-8 rounded-lg bg-gray-800 text-sm text-gray-300">
      <summary className="cursor-pointer px-4 py-3">{summary}</summary>
      <ul className="space-y-2 px-4 pb-4">
        {items.map(({id, label, reason}) => (
          <li key={id}>
            {label}
            {reason && <p className="mt-1 text-xs text-gray-400">Motivo: {reason}</p>}
          </li>
        ))}
      </ul>
    </details>
  );
}
