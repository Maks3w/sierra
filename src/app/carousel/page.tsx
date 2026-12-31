import PlaceCarousel from '@/components/PlaceCarousel';
import places from '@/config/placesConfig';
import {getCameraAgeMinutes} from '@/lib/webcams/cameraTimestamp';

export default async function CarouselPage({searchParams}: {
  searchParams: Promise<{
    place?: string | string[];
    index?: string | string[];
  }>;
}) {
  const {place: placeParam, index: indexParam} = await searchParams;
  const place = Array.isArray(placeParam) ? placeParam[0] : placeParam;
  const index = Array.isArray(indexParam) ? indexParam[0] : indexParam;
  const selectedPlace = places.find(({name}) => name === place);
  if (!selectedPlace) {
    return <p role="alert">No se encontró la localidad solicitada.</p>;
  }
  const webcams = selectedPlace.webcams;
  const ageMinutes = await Promise.all(webcams.map((webcam) => (
    getCameraAgeMinutes(webcam.url, webcam.headers)
  )));

  return (
    <PlaceCarousel
      webcams={webcams}
      ageMinutes={ageMinutes}
      initialIndex={Number(index ?? 0)}
      placeName={selectedPlace.name}
    />
  );
}
