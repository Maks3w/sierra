'use client'

import Carousel from '@/components/Carousel';
import {Suspense} from "react";
import {useSearchParams} from "next/navigation";
import places from '@/config/placesConfig';

function CarouselParams() {
  const searchParams = useSearchParams();
  const place = searchParams.get('place');
  const index = searchParams.get('index');
  const selectedPlace = places.find(p => p.name === place);
  if (!selectedPlace) {
    return <p role="alert">No se encontró la localidad solicitada.</p>;
  }
  const webcams = selectedPlace.webcams;
  const initialIndex = Number(index);

  const onClose = () => {
    window.location.href = `/${place}`;
  }

  return <Carousel
    webcams={webcams}
    initialIndex={initialIndex}
    onClose={onClose}
  />;
}

export default function CarouselPage() {
  return (
    <Suspense fallback={<p role="status">Cargando cámaras…</p>}>
      <CarouselParams/>
    </Suspense>
  );
};
