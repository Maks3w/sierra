import type {ReactNode} from 'react';

type CardTitleCategory =
  | 'incident'
  | 'pmv'
  | 'camera'
  | 'ski'
  | 'social'
  | 'weather'
  | 'bus'
  | 'train';

interface CardTitleProps {
  category: CardTitleCategory;
  icon?: ReactNode;
  children: ReactNode;
}

const ICONS: Record<CardTitleCategory, string> = {
  incident: '⚠️',
  pmv: '📟',
  camera: '📹',
  ski: '⛷️',
  social: '💬',
  weather: '🌦️',
  bus: '🚌',
  train: '🚆',
};

export default function CardTitle({category, icon, children}: CardTitleProps) {
  return (
    <h2 className="flex items-center gap-2 text-lg font-semibold p-4 bg-gray-700 text-white">
      <span aria-hidden="true" className="shrink-0 text-xl leading-none">
        {icon ?? ICONS[category]}
      </span>
      <span>{children}</span>
    </h2>
  );
}
