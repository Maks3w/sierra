'use client';

import {useEffect, useState} from 'react';

interface WebcamAgeProps {
  ageMinutes?: number | null;
}

export default function WebcamAge({ageMinutes}: WebcamAgeProps) {
  if (ageMinutes === undefined) return null;

  return <AgeTicker key={ageMinutes ?? 'unknown'} ageMinutes={ageMinutes}/>;
}

function AgeTicker({ageMinutes}: {ageMinutes: number | null}) {
  const [minuteTicks, setMinuteTicks] = useState(0);
  useEffect(() => {
    if (ageMinutes === null) return;

    const interval = setInterval(() => {
      setMinuteTicks((current) => current + 1);
    }, 60_000);

    return () => clearInterval(interval);
  }, [ageMinutes]);

  const elapsedMinutes = ageMinutes === null ? null : ageMinutes + minuteTicks;

  return (
    <p className="px-4 py-2 text-center text-sm text-gray-400">
      {elapsedMinutes === null
        ? 'Antigüedad no disponible'
        : `Imagen capturada hace ${elapsedMinutes === 0 ? 'menos de 1' : elapsedMinutes} min`}
    </p>
  );
}
