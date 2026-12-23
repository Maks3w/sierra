import type {ReactNode} from 'react';

interface RoadLocationMapLinkProps {
  road?: string | null;
  kilometerPoint?: string | number | null;
  latitude?: number | null;
  longitude?: number | null;
  children: ReactNode;
}

export default function RoadLocationMapLink({
  road,
  kilometerPoint,
  latitude,
  longitude,
  children,
}: RoadLocationMapLinkProps) {
  if (
    !road
    || kilometerPoint === null
    || kilometerPoint === undefined
    || !String(kilometerPoint).trim()
    || latitude === null
    || latitude === undefined
    || longitude === null
    || longitude === undefined
    || !Number.isFinite(latitude)
    || !Number.isFinite(longitude)
  ) {
    return children;
  }

  const searchParams = new URLSearchParams({
    api: '1',
    query: `${latitude},${longitude}`,
  });
  const href = `https://www.google.com/maps/search/?${searchParams.toString()}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-blue-300 underline decoration-dotted underline-offset-2 hover:text-blue-200"
    >
      {children}
    </a>
  );
}
