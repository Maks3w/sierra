import Link from 'next/link';
import RoadCarousel from '@/components/dgt/RoadCarousel';
import {getRoadCameras} from '@/lib/dgt/roadIncidents';
import {getCameraAgeMinutes} from '@/lib/webcams/cameraTimestamp';
import {splitByAvailability} from '@/lib/webcams/availability';

export const revalidate = 0;

const loadWebcams = async (cameraId?: string | string[]) => {
  const selectedCameraId = Array.isArray(cameraId) ? cameraId[0] : cameraId;

  try {
    const {available, unavailable} = await splitByAvailability(
      await getRoadCameras(),
      ({webcam}) => webcam,
    );
    const cameraUnavailable = Boolean(
      selectedCameraId
      && unavailable.some(({camera}) => camera.idCamara === selectedCameraId),
    );
    const webcams = cameraUnavailable ? [] : available.map(({webcam}) => webcam);

    return {
      webcams,
      ageMinutes: await Promise.all(webcams.map((webcam) => (
        getCameraAgeMinutes(webcam.url, webcam.headers)
      ))),
      initialIndex: Math.max(
        0,
        available.findIndex(({camera}) => camera.idCamara === selectedCameraId),
      ),
      loadFailed: false,
      cameraUnavailable,
    };
  } catch (error) {
    console.error('Failed to load the road cameras:', error);
    return {webcams: [], ageMinutes: [], initialIndex: 0, loadFailed: true, cameraUnavailable: false};
  }
};

export default async function RoadCarouselPage({searchParams}: {
  searchParams: Promise<{camera?: string | string[]}>
}) {
  const {camera} = await searchParams;
  const {webcams, ageMinutes, initialIndex, loadFailed, cameraUnavailable} = await loadWebcams(camera);

  if (webcams.length === 0) {
    return (
      <p role={loadFailed ? 'alert' : 'status'}>
        {loadFailed
          ? 'No se pudieron cargar las cámaras.'
          : cameraUnavailable
            ? 'Esta cámara no está disponible en este momento.'
            : 'No hay cámaras disponibles en este momento.'}{' '}
        <Link href="/roads" className="underline">Volver a Carreteras</Link>
      </p>
    );
  }

  return <RoadCarousel webcams={webcams} ageMinutes={ageMinutes} initialIndex={initialIndex}/>;
}
