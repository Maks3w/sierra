"use client"

import Image from 'next/image';
import {useCallback, useEffect, useRef, useState} from 'react';
import {Webcam, type CameraRefreshAttempt, type CameraRefreshAttemptResult} from "@/types/Places";
import type {CameraTimestampInfo} from '@/lib/webcams/cameraTimestamp';
import {resolveImagePipelineConfig} from '@/config/imagePipelineConfig';
import {useRefreshScheduler} from '@/hooks/useRefreshScheduler';

interface WebcamImageProps {
  webcam: Webcam,
  className?: string,
  onSnapshot?: (info: CameraTimestampInfo | null, pending: boolean) => void,
  onRefreshAttempt?: (attempt: CameraRefreshAttempt) => void,
  onNextAttemptAt?: (nextAttemptAt: number | null) => void,
  onAvailabilityChange?: (available: boolean, reason?: string) => void,
  verifyTimestamp?: boolean,
}

interface PendingCameraSnapshot {
  imageUrl: string;
  image: Blob | null;
  lastModified: string | null;
  attemptId: number;
  mode: 'direct' | 'proxy';
  imageLoaded: boolean;
  verificationComplete: boolean;
  verificationInfo: CameraTimestampInfo | null;
  verificationError: string | null;
}

const WebcamImage = ({webcam, className, onSnapshot, onRefreshAttempt, onNextAttemptAt, onAvailabilityChange, verifyTimestamp = Boolean(onSnapshot)}: WebcamImageProps) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const imageUrlRef = useRef<string | null>(null);
  const previousImageUrlRef = useRef<string | null>(null);
  const pendingSnapshotRef = useRef<PendingCameraSnapshot | null>(null);
  const requestInFlight = useRef(false);
  const requestController = useRef<AbortController | null>(null);
  const verificationController = useRef<AbortController | null>(null);
  const onSnapshotRef = useRef(onSnapshot);
  const onRefreshAttemptRef = useRef(onRefreshAttempt);
  const onNextAttemptAtRef = useRef(onNextAttemptAt);
  const onAvailabilityChangeRef = useRef(onAvailabilityChange);
  const verifyTimestampRef = useRef(verifyTimestamp);
  const attemptSequenceRef = useRef(0);
  const activeAttemptRef = useRef<{id: number; attempt: CameraRefreshAttempt} | null>(null);
  const lastVerifiedTimestampRef = useRef<number | null>(null);
  // Primitives keep the timer stable when a page refresh passes an equal but new webcam object.
  const {url} = webcam;
  const pipelineConfig = resolveImagePipelineConfig(new URL(url));
  if (!pipelineConfig) throw new Error(`Unknown image configuration: ${url}`);
  const usesParallelDirectLoading = pipelineConfig.parallelDirect && !pipelineConfig.proxy;
  const refreshIntervalMinutes = pipelineConfig.freshness.refreshIntervalMinutes;

  useEffect(() => {
    onSnapshotRef.current = onSnapshot;
    onRefreshAttemptRef.current = onRefreshAttempt;
    onNextAttemptAtRef.current = onNextAttemptAt;
    onAvailabilityChangeRef.current = onAvailabilityChange;
    verifyTimestampRef.current = verifyTimestamp;
  }, [onAvailabilityChange, onNextAttemptAt, onRefreshAttempt, onSnapshot, verifyTimestamp]);

  const publishRefreshAttempt = useCallback((id: number, attempt: CameraRefreshAttempt) => {
    if (activeAttemptRef.current?.id !== id) return;
    activeAttemptRef.current = {id, attempt};
    onRefreshAttemptRef.current?.(attempt);
  }, []);

  const finishRefreshAttempt = useCallback((
    id: number,
    result: CameraRefreshAttemptResult,
    error?: string,
  ) => {
    const activeAttempt = activeAttemptRef.current;
    if (activeAttempt?.id !== id) return;
    publishRefreshAttempt(id, {
      ...activeAttempt.attempt,
      completedAt: Date.now(),
      result,
      ...(error ? {error} : {}),
    });
  }, [publishRefreshAttempt]);

  const completeTimestampVerification = useCallback((
    loadedImageUrl: string,
    attemptId: number,
    info: CameraTimestampInfo | null,
    error: string | null,
  ) => {
    if (loadedImageUrl !== imageUrlRef.current) return;
    if (error) {
      console.error(`Failed to verify camera snapshot: ${url}`, error);
      onSnapshotRef.current?.(null, false);
      finishRefreshAttempt(attemptId, 'error', error);
      return;
    }

    onSnapshotRef.current?.(info, false);
    if (info?.outOfService) {
      finishRefreshAttempt(attemptId, 'out-of-service');
    } else if (
      info?.classification === 'assessed' &&
      info.timestamp !== null &&
      Number.isFinite(info.timestamp)
    ) {
      const previousTimestamp = lastVerifiedTimestampRef.current;
      let result: CameraRefreshAttemptResult;
      if (previousTimestamp === null) {
        result = 'checked';
        lastVerifiedTimestampRef.current = info.timestamp;
      } else if (info.timestamp > previousTimestamp) {
        result = 'newer';
        lastVerifiedTimestampRef.current = info.timestamp;
      } else if (info.timestamp === previousTimestamp) {
        result = 'unchanged';
      } else {
        result = 'older';
      }
      finishRefreshAttempt(attemptId, result);
    } else {
      finishRefreshAttempt(attemptId, 'unverified');
    }
  }, [finishRefreshAttempt, url]);

  const loadProxySnapshot = useCallback(async (
    attemptId: number,
    controller: AbortController,
  ) => {
    const params = new URLSearchParams({url, refresh: String(Date.now())});
    try {
      const response = await fetch(`/cameraSnapshot?${params}`, {
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`el servidor respondió con HTTP ${response.status}`);

      const image = await response.blob();
      if (controller.signal.aborted || activeAttemptRef.current?.id !== attemptId) return;
      onAvailabilityChangeRef.current?.(true);
      const nextImageUrl = URL.createObjectURL(image);
      previousImageUrlRef.current = imageUrlRef.current;
      imageUrlRef.current = nextImageUrl;
      pendingSnapshotRef.current = {
        imageUrl: nextImageUrl,
        image,
        lastModified: response.headers.get('x-camera-last-modified'),
        attemptId,
        mode: 'proxy',
        imageLoaded: false,
        verificationComplete: false,
        verificationInfo: null,
        verificationError: null,
      };
      setImageUrl(nextImageUrl);
    } catch (caught) {
      if (controller.signal.aborted || activeAttemptRef.current?.id !== attemptId) return;
      const errorMessage = caught instanceof Error ? caught.message : 'Error desconocido.';
      console.error(`Failed to load camera snapshot: ${url}`, caught);
      onAvailabilityChangeRef.current?.(false, caught instanceof Error
        ? `No se pudo descargar la imagen: ${caught.message}`
        : 'No se pudo descargar la imagen de la cámara.');
      finishRefreshAttempt(attemptId, 'error', errorMessage);
      setError(true);
      setLoading(false);
      pendingSnapshotRef.current = null;
      onSnapshotRef.current?.(null, false);
    }
  }, [finishRefreshAttempt, url]);

  const refreshHandler = useCallback(async (scheduledAt: number) => {
    if (requestInFlight.current) return;

    requestInFlight.current = true;
    const attemptId = ++attemptSequenceRef.current;
    const attempt: CameraRefreshAttempt = {
      scheduledAt,
      startedAt: Date.now(),
      completedAt: null,
      result: 'pending',
    };
    activeAttemptRef.current = {id: attemptId, attempt};
    publishRefreshAttempt(attemptId, attempt);
    const controller = new AbortController();
    requestController.current = controller;
    setLoading(true);
    setError(false);
    pendingSnapshotRef.current = null;
    verificationController.current?.abort();
    verificationController.current = null;
    onSnapshotRef.current?.(null, true);

    try {
      if (usesParallelDirectLoading) {
        const directImageUrl = new URL(url);
        directImageUrl.searchParams.set('t', String(Date.now()));
        const nextImageUrl = directImageUrl.toString();
        const shouldVerify = verifyTimestampRef.current && Boolean(onSnapshotRef.current);
        const directSnapshot: PendingCameraSnapshot = {
          imageUrl: nextImageUrl,
          image: null,
          lastModified: null,
          attemptId,
          mode: 'direct',
          imageLoaded: false,
          verificationComplete: !shouldVerify,
          verificationInfo: null,
          verificationError: null,
        };
        previousImageUrlRef.current = imageUrlRef.current;
        imageUrlRef.current = nextImageUrl;
        pendingSnapshotRef.current = directSnapshot;
        setImageUrl(nextImageUrl);

        if (shouldVerify) {
          const verification = new AbortController();
          verificationController.current = verification;
          const params = new URLSearchParams({url});
          void fetch(`/cameraTimestamp?${params}`, {
            method: 'POST',
            cache: 'no-store',
            signal: verification.signal,
          }).then(async (response) => {
            if (!response.ok) throw new Error(`Camera verification returned HTTP ${response.status}`);
            return response.json() as Promise<CameraTimestampInfo | null>;
          }).then((info) => {
            if (verification.signal.aborted || pendingSnapshotRef.current !== directSnapshot) return;
            directSnapshot.verificationInfo = info;
            directSnapshot.verificationComplete = true;
            if (directSnapshot.imageLoaded) {
              pendingSnapshotRef.current = null;
              completeTimestampVerification(nextImageUrl, attemptId, info, null);
            }
          }).catch((caught: unknown) => {
            if (verification.signal.aborted || pendingSnapshotRef.current !== directSnapshot) return;
            directSnapshot.verificationError = caught instanceof Error
              ? caught.message
              : 'No se pudo verificar la fecha de captura.';
            directSnapshot.verificationComplete = true;
            if (directSnapshot.imageLoaded) {
              pendingSnapshotRef.current = null;
              completeTimestampVerification(
                nextImageUrl,
                attemptId,
                null,
                directSnapshot.verificationError,
              );
            }
          }).finally(() => {
            if (verificationController.current === verification) verificationController.current = null;
          });
        }
        return;
      }

      await loadProxySnapshot(attemptId, controller);
    } finally {
      if (requestController.current === controller) {
        requestController.current = null;
        requestInFlight.current = false;
      }
    }
  }, [completeTimestampVerification, loadProxySnapshot, publishRefreshAttempt, url, usesParallelDirectLoading]);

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
      pendingSnapshot.imageLoaded = true;
      if (pendingSnapshot.mode === 'direct') {
        if (pendingSnapshot.verificationComplete) {
          pendingSnapshotRef.current = null;
          completeTimestampVerification(
            loadedImageUrl,
            pendingSnapshot.attemptId,
            pendingSnapshot.verificationInfo,
            pendingSnapshot.verificationError,
          );
        }
        return;
      }

      pendingSnapshotRef.current = null;
      if (verifyTimestampRef.current && onSnapshotRef.current && pendingSnapshot.image) {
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
          completeTimestampVerification(loadedImageUrl, pendingSnapshot.attemptId, info, null);
        }).catch((caught: unknown) => {
          if (controller.signal.aborted || loadedImageUrl !== imageUrlRef.current) return;
          completeTimestampVerification(
            loadedImageUrl,
            pendingSnapshot.attemptId,
            null,
            caught instanceof Error ? caught.message : 'No se pudo verificar la fecha de captura.',
          );
        }).finally(() => {
          if (verificationController.current === controller) verificationController.current = null;
        });
      } else {
        completeTimestampVerification(loadedImageUrl, pendingSnapshot.attemptId, null, null);
      }
    }
  };

  const handleImageError = (failedImageUrl: string) => {
    if (failedImageUrl !== imageUrlRef.current) return;

    const pendingSnapshot = pendingSnapshotRef.current;
    if (pendingSnapshot?.imageUrl === failedImageUrl && pendingSnapshot.mode === 'direct') {
      pendingSnapshotRef.current = null;
      verificationController.current?.abort();
      verificationController.current = null;
      setLoading(true);
      setError(false);
      requestController.current?.abort();
      const controller = new AbortController();
      requestController.current = controller;
      requestInFlight.current = true;
      void loadProxySnapshot(pendingSnapshot.attemptId, controller).finally(() => {
        if (requestController.current === controller) {
          requestController.current = null;
          requestInFlight.current = false;
        }
      });
      return;
    }

    setLoading(false);
    setError(true);
    if (pendingSnapshot?.imageUrl === failedImageUrl) {
      finishRefreshAttempt(pendingSnapshot.attemptId, 'error', 'El navegador no pudo interpretar la imagen recibida.');
    }
    onAvailabilityChangeRef.current?.(false, 'El navegador no pudo interpretar la imagen recibida.');
    pendingSnapshotRef.current = null;
    verificationController.current?.abort();
    verificationController.current = null;
    onSnapshotRef.current?.(null, false);
  };

  const requestRefresh = useCallback((scheduledAt: number) => {
    void refreshHandler(scheduledAt);
  }, [refreshHandler]);
  const nextAttemptAt = useRefreshScheduler(refreshIntervalMinutes * 60_000, requestRefresh, true);

  useEffect(() => {
    onNextAttemptAtRef.current?.(nextAttemptAt);
  }, [nextAttemptAt]);

  useEffect(() => () => {
      requestInFlight.current = false;
      requestController.current?.abort();
      requestController.current = null;
      verificationController.current?.abort();
      verificationController.current = null;
      if (imageUrlRef.current) URL.revokeObjectURL(imageUrlRef.current);
      if (previousImageUrlRef.current) URL.revokeObjectURL(previousImageUrlRef.current);
  }, [url]);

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