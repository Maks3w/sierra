'use client';

import Link from 'next/link';
import {useCallback, useEffect, useMemo, useState, type ReactNode} from 'react';
import WebcamImage from './WebcamImage';
import ImageFreshness from './ImageFreshness';
import CardTitle from './CardTitle';
import {imageTimestampDefaults, resolveImagePipelineConfig} from '@/config/imagePipelineConfig';
import type {CameraFreshness, CameraTimestampInfo} from '@/lib/webcams/cameraTimestamp';
import {Webcam} from '@/types/Places';
import {useUnavailableResource} from '@/components/UnavailableResources';

interface WebcamCardProps {
  webcam: Webcam;
  href: string;
  title?: ReactNode;
  linkLabel?: string;
  prefetch?: boolean;
  availabilityMode?: 'dynamic' | 'fixed';
}

interface WebcamCardFallbackProps {
  webcam: Webcam;
  href: string;
}

export const WebcamCardFallback = ({webcam, href}: WebcamCardFallbackProps) => (
  <div className="bg-gray-800 rounded-lg shadow-md overflow-hidden">
    <CardTitle
      category="camera"
      trailing={
        <span role="status" className="shrink-0 rounded bg-gray-600 px-2 py-1 text-xs font-semibold text-white">
          Verificando…
        </span>
      }
    >
      {webcam.name}
    </CardTitle>
    <Link href={href} aria-label={`Ampliar cámara ${webcam.name}`} prefetch={false} className="block">
      <div className="aspect-w-16 aspect-h-9 relative overflow-hidden">
        <WebcamImage webcam={webcam} className="max-w-full h-auto cursor-pointer"/>
      </div>
    </Link>
  </div>
);

const WebcamCard = ({
  webcam,
  href,
  title = webcam.name,
  linkLabel = `Ampliar cámara ${webcam.name}`,
  prefetch = false,
  availabilityMode = 'dynamic',
}: WebcamCardProps) => {
  const [snapshot, setSnapshot] = useState<CameraTimestampInfo | null>(null);
  const [snapshotAgeMinutes, setSnapshotAgeMinutes] = useState<number | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<'verifying' | 'ready' | 'error'>('verifying');
  const [unavailableReason, setUnavailableReason] = useState<string | null>(null);
  const [isOutOfService, setIsOutOfService] = useState(false);
  const reportUnavailable = useUnavailableResource(webcam.url, title, 'camera');
  const handleSnapshot = useCallback((info: CameraTimestampInfo | null, pending: boolean) => {
    if (pending) {
      setSnapshot(null);
      setSnapshotAgeMinutes(null);
      setVerificationStatus('verifying');
      return;
    }

    setSnapshot(info);
    if (info?.outOfService) {
      setIsOutOfService(true);
      setUnavailableReason('La imagen indica que la cámara está fuera de servicio.');
    } else if (info) {
      setIsOutOfService(false);
      setUnavailableReason(null);
    }
    setSnapshotAgeMinutes(
      info?.classification === 'uncertain' || info?.timestamp == null
        ? null
        : Math.max(0, Math.floor((Date.now() - info.timestamp) / 60_000)),
    );
    setVerificationStatus(info ? 'ready' : 'error');
  }, []);
  const handleAvailabilityChange = useCallback((available: boolean, reason?: string) => {
    if (available && isOutOfService) {
      setSnapshot(null);
      setSnapshotAgeMinutes(null);
      setVerificationStatus('verifying');
      return;
    }

    if (available) {
      setUnavailableReason(null);
      setSnapshot(null);
      setSnapshotAgeMinutes(null);
      setVerificationStatus('verifying');
    } else {
      setUnavailableReason(reason ?? 'La imagen de la cámara no está disponible.');
    }
  }, [isOutOfService]);
  const snapshotFreshness: CameraFreshness = useMemo(() => ({
    ageMinutes: snapshotAgeMinutes,
    capturedAt: snapshot?.timestamp ?? null,
    lastModified: snapshot?.lastModified ?? null,
    hideAfterMinutes: (
      resolveImagePipelineConfig(new URL(webcam.url))?.freshness.maxAgeMs
      ?? imageTimestampDefaults.freshness.maxAgeMs
    ) / 60_000,
    captureSource: snapshot?.source ?? null,
    classification: snapshot?.classification ?? 'assessed',
    uncertaintyReason: snapshot?.uncertaintyReason ?? null,
    ocrReading: snapshot?.ocrReading ?? null,
    ocrTime: snapshot?.ocrTime ?? null,
    outOfService: verificationStatus === 'ready' && Boolean(snapshot?.outOfService),
  }), [snapshot, snapshotAgeMinutes, verificationStatus, webcam.url]);
  const unavailable = Boolean(unavailableReason) || isOutOfService;
  const card = useMemo(() => (
    <div className="bg-gray-800 rounded-lg shadow-md overflow-hidden">
      <ImageFreshness
        {...snapshotFreshness}
        outOfService={unavailable}
        freshUntilMinutes={webcam.refreshInterval + webcam.delayTime}
        titleCategory="camera"
        title={title}
        href={href}
        linkLabel={linkLabel}
        prefetch={prefetch}
        refreshInterval={webcam.refreshInterval}
        delayTime={webcam.delayTime}
        verificationStatus={verificationStatus}
      >
        <WebcamImage
          webcam={webcam}
          className="max-w-full h-auto cursor-pointer"
          onSnapshot={handleSnapshot}
          onAvailabilityChange={handleAvailabilityChange}
        />
      </ImageFreshness>
    </div>
  ), [handleAvailabilityChange, handleSnapshot, href, linkLabel, prefetch, snapshotFreshness, title, unavailable, verificationStatus, webcam]);

  useEffect(() => {
    if (availabilityMode === 'dynamic') {
      reportUnavailable(unavailable ? unavailableReason ?? 'La imagen de la cámara no está disponible.' : null, card);
    }
  }, [availabilityMode, card, reportUnavailable, unavailable, unavailableReason]);

  return availabilityMode === 'dynamic' && unavailable ? null : card;
};

export default WebcamCard;