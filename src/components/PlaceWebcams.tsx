import Section from '@/components/Section';
import UnavailableItems from '@/components/UnavailableItems';
import WebcamCard from '@/components/WebcamCard';
import type {Place} from '@/types/Places';

interface PlaceWebcamsProps {
  place: Place;
}

export function PlaceWebcamsFallback({place}: PlaceWebcamsProps) {
  const unavailable = place.webcams.filter(({unavailableReason}) => unavailableReason);

  return <UnavailableItems
    cameras={unavailable.map((webcam) => ({
      id: webcam.name,
      label: webcam.name,
      reason: webcam.unavailableReason,
    }))}
  />;
}

export default function PlaceWebcams({place}: PlaceWebcamsProps) {
  const webcams = place.webcams
    // The carousel opens by position in the full list, so keep the original index.
    .map((webcam, index) => ({webcam, index}))
    .filter(({webcam}) => !webcam.unavailableReason);
  const unavailable = place.webcams
    .filter(({unavailableReason}) => unavailableReason)
    .map((webcam) => ({
      id: webcam.name,
      label: webcam.name,
      reason: webcam.unavailableReason,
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
