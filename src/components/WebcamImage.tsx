"use client"

import Image from 'next/image';
import {useCallback, useEffect, useRef, useState} from 'react';
import {Webcam} from "@/types/Places";
import type {CameraTimestampInfo} from '@/lib/webcams/cameraTimestamp';

interface WebcamImageProps {
  webcam: Webcam,
  className?: string,
  onSnapshot?: (info: CameraTimestampInfo | null, pending: boolean) => void,
  onAvailabilityChange?: (available: boolean, reason?: string) => void,
  verifyTimestamp?: boolean,
}

const WebcamImage = ({webcam, className, onSnapshot, onAvailabilityChange, verifyTimestamp = Boolean(onSnapshot)}: WebcamImageProps) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const imageUrlRef = useRef<string | null>(null);
  const previousImageUrlRef = useRef<string | null>(null);
  const pendingSnapshotRef = useRef<{
    imageUrl: string;
    image: Blob;
    lastModified: string | null;
  } | null>(null);
  const requestInFlight = useRef(false);
  const requestController = useRef<AbortController | null>(null);
  const verificationController = useRef<AbortController | null>(null);
  const onSnapshotRef = useRef(onSnapshot);
  const onAvailabilityChangeRef = useRef(onAvailabilityChange);
  const verifyTimestampRef = useRef(verifyTimestamp);
  // Primitives keep the timer stable when a page refresh passes an equal but new webcam object.
  const {url, refreshInterval} = webcam;

  useEffect(() => {
    onSnapshotRef.current = onSnapshot;
    onAvailabilityChangeRef.current = onAvailabilityChange;
    verifyTimestampRef.current = verifyTimestamp;
  }, [onAvailabilityChange, onSnapshot, verifyTimestamp]);

  const refreshHandler = useCallback(async () => {
    if (requestInFlight.current) return;

    requestInFlight.current = true;
    const controller = new AbortController();
    requestController.current = controller;
    setLoading(true);
    setError(false);
    pendingSnapshotRef.current = null;
    verificationController.current?.abort();
    verificationController.current = null;
    onSnapshotRef.current?.(null, true);

    try {
      const params = new URLSearchParams({url, refresh: String(Date.now())});
      const response = await fetch(`/cameraSnapshot?${params}`, {
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`el servidor respondió con HTTP ${response.status}`);

      const image = await response.blob();
      if (controller.signal.aborted) return;
      onAvailabilityChangeRef.current?.(true);
      const nextImageUrl = URL.createObjectURL(image);
      previousImageUrlRef.current = imageUrlRef.current;
      imageUrlRef.current = nextImageUrl;
      pendingSnapshotRef.current = {
        imageUrl: nextImageUrl,
        image,
        lastModified: response.headers.get('x-camera-last-modified'),
      };
      setImageUrl(nextImageUrl);
    } catch (caught) {
      if (!controller.signal.aborted) {
        console.error(`Failed to load camera snapshot: ${url}`, caught);
        onAvailabilityChangeRef.current?.(false, caught instanceof Error
          ? `No se pudo descargar la imagen: ${caught.message}`
          : 'No se pudo descargar la imagen de la cámara.');
        setError(true);
        setLoading(false);
        pendingSnapshotRef.current = null;
        onSnapshotRef.current?.(null, false);
      }
    } finally {
      if (requestController.current === controller) {
        requestController.current = null;
        requestInFlight.current = false;
      }
    }
  }, [url]);

  const handleImageLoad = (loadedImageUrl: string) => {
    if (loadedImageUrl !== imageUrlRef.current) return;

    setLoading(false);
    setError(false);
    onAvailabilityChangeRef.current?.(true);
    if (previousImageUrlRef.current) {
      URL.revokeObjectURL(previousImageUrlRef.current);
      previousImageUrlRef.current = null;
    }
    const pendingSnapshot = pendingSnapshotRef.current;
    if (pendingSnapshot?.imageUrl === loadedImageUrl) {
      pendingSnapshotRef.current = null;
      if (verifyTimestampRef.current && onSnapshotRef.current) {
        const controller = new AbortController();
        verificationController.current?.abort();
        verificationController.current = controller;
        const params = new URLSearchParams({url});
        const headers = new Headers({'Content-Type': pendingSnapshot.image.type || 'application/octet-stream'});
        if (pendingSnapshot.lastModified) {
          headers.set('x-camera-last-modified', pendingSnapshot.lastModified);
        }
        void fetch(`/cameraSnapshot?${params}`, {
          method: 'POST',
          headers,
          body: pendingSnapshot.image,
          cache: 'no-store',
          signal: controller.signal,
        }).then(async (response) => {
          if (!response.ok) throw new Error(`Camera verification returned HTTP ${response.status}`);
          return response.json() as Promise<CameraTimestampInfo | null>;
        }).then((info) => {
          if (controller.signal.aborted || loadedImageUrl !== imageUrlRef.current) return;
          onSnapshotRef.current?.(info, false);
        }).catch((caught: unknown) => {
          if (controller.signal.aborted || loadedImageUrl !== imageUrlRef.current) return;
          console.error(`Failed to verify camera snapshot: ${url}`, caught);
          onSnapshotRef.current?.(null, false);
        }).finally(() => {
          if (verificationController.current === controller) verificationController.current = null;
        });
      } else {
        onSnapshotRef.current?.(null, false);
      }
    }
  };

  const handleImageError = (failedImageUrl: string) => {
    if (failedImageUrl !== imageUrlRef.current) return;

    setLoading(false);
    setError(true);
    onAvailabilityChangeRef.current?.(false, 'El navegador no pudo interpretar la imagen recibida.');
    pendingSnapshotRef.current = null;
    verificationController.current?.abort();
    verificationController.current = null;
    onSnapshotRef.current?.(null, false);
  };

  useEffect(() => {
    const initialRefresh = setTimeout(refreshHandler, 0);
    const interval = setInterval(refreshHandler, refreshInterval * 60 * 1000);
    return () => {
      clearTimeout(initialRefresh);
      clearInterval(interval);
      requestController.current?.abort();
      verificationController.current?.abort();
      if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
      if (previousImageUrlRef.current) URL.revokeObjectURL(previousImageUrlRef.current);
    };
  }, [refreshHandler, refreshInterval]);

  return (
    <div data-testid="webcam-image">
      {loading && (
        <div data-testid="webcam_image-loader"
             className="absolute inset-0 flex items-center justify-center bg-gray-800 bg-opacity-75">
          <div className="loader"></div>
        </div>
      )}
      {imageUrl && (
        <Image
          key={imageUrl}
          src={imageUrl}
          alt={`${webcam.providerName} - ${webcam.providerImage}`}
          width={800}
          height={600}
          className={className}
          loading="lazy"
          onLoad={() => handleImageLoad(imageUrl)}
          onError={() => handleImageError(imageUrl)}
          unoptimized
        />
      )}
      {error && (
        <p role="alert" className="text-center text-red-300">
          No se pudo cargar la imagen de esta cámara. Motivo: el navegador no ha podido descargarla o interpretarla.
        </p>
      )}
    </div>
  );
};

export default WebcamImage;