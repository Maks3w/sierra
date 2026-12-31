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
  trailing?: ReactNode;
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

export default function CardTitle({category, icon, trailing, children}: CardTitleProps) {
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2 bg-gray-700 text-white">
      <h3 className="flex min-w-0 flex-1 items-center gap-2 text-lg font-semibold leading-tight">
        <span aria-hidden="true" className="shrink-0 text-xl leading-none">
          {icon ?? ICONS[category]}
        </span>
        <span className="min-w-0 break-words">{children}</span>
      </h3>
      {trailing}
    </div>
  );
}
