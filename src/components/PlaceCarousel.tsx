'use client';

import Carousel from '@/components/Carousel';
import {useRouter} from 'next/navigation';
import type {Webcam} from '@/types/Places';

interface PlaceCarouselProps {
  webcams: Webcam[];
  initialIndex: number;
  placeName: string;
}

export default function PlaceCarousel({
  webcams,
  initialIndex,
  placeName,
}: PlaceCarouselProps) {
  const router = useRouter();

  return (
    <Carousel
      webcams={webcams}
      initialIndex={initialIndex}
      onClose={() => router.push(`/${placeName}`)}
    />
  );
}
