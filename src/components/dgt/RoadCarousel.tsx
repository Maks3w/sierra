'use client';

import {useRouter} from 'next/navigation';
import Carousel from '@/components/Carousel';
import type {Webcam} from '@/types/Places';

interface RoadCarouselProps {
  webcams: Webcam[];
  ageMinutes: (number | null)[];
  initialIndex: number;
}

export default function RoadCarousel({webcams, ageMinutes, initialIndex}: RoadCarouselProps) {
  const router = useRouter();

  return (
    <Carousel
      webcams={webcams}
      ageMinutes={ageMinutes}
      initialIndex={initialIndex}
      onClose={() => router.push('/roads')}
    />
  );
}
