import Link from 'next/link';
import CardTitle from '@/components/CardTitle';
import Section from '@/components/Section';
import UnavailableItems from '@/components/UnavailableItems';
import WebcamCard from '@/components/WebcamCard';
import {getCameraAgeMinutes} from '@/lib/webcams/cameraTimestamp';
import {splitByAvailability} from '@/lib/webcams/availability';
import type {Place} from '@/types/Places';

interface PlaceWebcamsProps {
  place: Place;
}

export function PlaceWebcamsFallback({place}: PlaceWebcamsProps) {
  return (
    <Section title="Cámaras">
      {place.webcams.map(({name}) => (
        <div className="bg-gray-800 rounded-lg shadow-md overflow-hidden" key={name}>
          <CardTitle category="camera">{name}</CardTitle>
          <div className="aspect-video animate-pulse bg-gray-700/50"/>
        </div>
      ))}
    </Section>
  );
}

export default async function PlaceWebcams({place}: PlaceWebcamsProps) {
  const {available, unavailable} = await splitByAvailability(
    // The carousel opens by position in the full list, so keep the original index.
    place.webcams.map((webcam, index) => ({webcam, index})),
    ({webcam}) => webcam,
  );
  const ageMinutes = await Promise.all(available.map(({webcam}) => (
    getCameraAgeMinutes(webcam.url, webcam.headers)
  )));

  return (
    <>
      {available.length > 0 && (
        <Section title="Cámaras">
          {available.map(({webcam, index}, position) => (
            <Link key={webcam.name} href={`/carousel?place=${place.name}&index=${index}`}>
              <WebcamCard webcam={webcam} ageMinutes={ageMinutes[position]}/>
            </Link>
          ))}
        </Section>
      )}
      <UnavailableItems
        cameras={unavailable.map(({webcam}) => ({id: webcam.name, label: webcam.name}))}
      />
    </>
  );
}
