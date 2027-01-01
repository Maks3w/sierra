import Section from '@/components/Section';
import UnavailableItems from '@/components/UnavailableItems';
import WebcamCard from '@/components/WebcamCard';
import type {Place} from '@/types/Places';

interface PlaceWebcamsProps {
  place: Place;
}

export function PlaceWebcamsFallback({place}: PlaceWebcamsProps) {
  return <UnavailableItems
    cameras={place.webcams.flatMap((webcam, index) => webcam.unavailableReason ? [{
      id: webcam.name,
      card: <WebcamCard
        webcam={webcam}
        href={`/carousel?place=${place.name}&index=${index}`}
        availabilityMode="fixed"
      />,
    }] : [])}
  />;
}

export default function PlaceWebcams({place}: PlaceWebcamsProps) {
  const webcams = place.webcams
    // The carousel opens by position in the full list, so keep the original index.
    .map((webcam, index) => ({webcam, index}))
    .filter(({webcam}) => !webcam.unavailableReason);
  const unavailable = place.webcams
    .map((webcam, index) => ({webcam, index}))
    .filter(({webcam}) => webcam.unavailableReason)
    .map(({webcam, index}) => ({
      id: webcam.name,
      card: <WebcamCard
        webcam={webcam}
        href={`/carousel?place=${place.name}&index=${index}`}
        availabilityMode="fixed"
      />,
    }));

  return (
    <>
      {webcams.length > 0 && (
        <Section title="Cámaras">
          {webcams.map(({webcam, index}) => (
            <WebcamCard
              key={webcam.name}
              webcam={webcam}
              href={`/carousel?place=${place.name}&index=${index}`}
            />
          ))}
        </Section>
      )}
      <UnavailableItems cameras={unavailable}/>
    </>
  );
}
