import type {ReactNode} from 'react';

interface UnavailableItem {
  id: string;
  label: ReactNode;
}

interface UnavailableItemsProps {
  panels?: UnavailableItem[];
  cameras?: UnavailableItem[];
}

const pluralize = (count: number, singular: string, plural: string) => (
  `${count} ${count === 1 ? singular : plural}`
);

export default function UnavailableItems({panels = [], cameras = []}: UnavailableItemsProps) {
  const items = [...panels, ...cameras];
  if (items.length === 0) return null;

  const summary = [
    panels.length > 0 && pluralize(panels.length, 'panel sin mensaje', 'paneles sin mensaje'),
    cameras.length > 0 && pluralize(cameras.length, 'cámara no disponible', 'cámaras no disponibles'),
  ].filter(Boolean).join(' · ');

  return (
    <details className="mb-8 rounded-lg bg-gray-800 text-sm text-gray-300">
      <summary className="cursor-pointer px-4 py-3">{summary}</summary>
      <ul className="space-y-2 px-4 pb-4">
        {items.map(({id, label}) => <li key={id}>{label}</li>)}
      </ul>
    </details>
  );
}
