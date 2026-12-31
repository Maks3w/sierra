import Link from 'next/link';
import RoadCarousel from '@/components/dgt/RoadCarousel';
import {getRoadCameras} from '@/lib/dgt/roadIncidents';

export const revalidate = 0;

const loadWebcams = async (cameraId?: string | string[]) => {
  const selectedCameraId = Array.isArray(cameraId) ? cameraId[0] : cameraId;

  try {
    const cameras = await getRoadCameras();
    const webcams = cameras.map(({webcam}) => webcam);

    return {
      webcams,
      initialIndex: Math.max(
        0,
        cameras.findIndex(({camera}) => camera.idCamara === selectedCameraId),
      ),
      loadFailed: false,
    };
  } catch (error) {
    console.error('Failed to load the road cameras:', error);
    return {webcams: [], initialIndex: 0, loadFailed: true};
  }
};

export default async function RoadCarouselPage({searchParams}: {
  searchParams: Promise<{camera?: string | string[]}>
}) {
  const {camera} = await searchParams;
  const {webcams, initialIndex, loadFailed} = await loadWebcams(camera);

  if (webcams.length === 0) {
    return (
      <p role={loadFailed ? 'alert' : 'status'}>
        {loadFailed
          ? 'No se pudieron cargar las cámaras.'
          : 'No hay cámaras disponibles en este momento.'}{' '}
        <Link href="/roads" className="underline">Volver a Carreteras</Link>
      </p>
    );
  }

  return <RoadCarousel webcams={webcams} initialIndex={initialIndex}/>;
}
