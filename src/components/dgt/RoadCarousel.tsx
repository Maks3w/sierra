'use client';

import {useRouter} from 'next/navigation';
import Carousel from '@/components/Carousel';
import type {Webcam} from '@/types/Places';

interface RoadCarouselProps {
  webcams: Webcam[];
  initialIndex: number;
}

export default function RoadCarousel({webcams, initialIndex}: RoadCarouselProps) {
  const router = useRouter();

  return (
    <Carousel
      webcams={webcams}
      initialIndex={initialIndex}
      onClose={() => router.push('/roads')}
    />
  );
}
