import PlaceCarousel from '@/components/PlaceCarousel';
import places from '@/config/imagePipelineConfig';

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

  return (
    <PlaceCarousel
      webcams={webcams}
      initialIndex={Number(index ?? 0)}
      placeName={selectedPlace.name}
    />
  );
}
