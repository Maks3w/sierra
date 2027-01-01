import Section from '@/components/Section';
import WebcamCard from '@/components/WebcamCard';
import type {Place} from '@/types/Places';

interface PlaceWebcamsProps {
  place: Place;
}

export function PlaceWebcamsFallback() {
  return null;
}

export default function PlaceWebcams({place}: PlaceWebcamsProps) {
  const webcams = place.webcams
    // The carousel opens by position in the full list, so keep the original index.
    .map((webcam, index) => ({webcam, index}));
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
