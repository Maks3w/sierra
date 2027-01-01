import Section from '@/components/Section';
import WebcamCard from '@/components/WebcamCard';
import type {UnavailableItem} from '@/components/UnavailableItems';
import type {Place} from '@/types/Places';

interface PlaceWebcamsProps {
  place: Place;
}

export function getUnavailableWebcams(place: Place): UnavailableItem[] {
  return place.webcams.flatMap((webcam, index) => webcam.unavailableReason ? [{
    id: webcam.name,
    card: <WebcamCard
      webcam={webcam}
      href={`/carousel?place=${place.name}&index=${index}`}
      availabilityMode="fixed"
    />,
  }] : []);
}

export function PlaceWebcamsFallback() {
  return null;
}

export default function PlaceWebcams({place}: PlaceWebcamsProps) {
  const webcams = place.webcams
    // The carousel opens by position in the full list, so keep the original index.
    .map((webcam, index) => ({webcam, index}))
    .filter(({webcam}) => !webcam.unavailableReason);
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
    </>
  );
}
