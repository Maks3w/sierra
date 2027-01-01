'use client';

import Link from 'next/link';
import {useCallback, useState, type ReactNode} from 'react';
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
}: WebcamCardProps) => {
  const [snapshot, setSnapshot] = useState<CameraTimestampInfo | null>(null);
  const [snapshotAgeMinutes, setSnapshotAgeMinutes] = useState<number | null>(null);
  const [verificationStatus, setVerificationStatus] = useState<'verifying' | 'ready' | 'error'>('verifying');
  const [unavailableReason, setUnavailableReason] = useState<string | null>(null);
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
      const reason = 'La imagen indica que la cámara está fuera de servicio.';
      setUnavailableReason(reason);
      reportUnavailable(reason);
    } else if (info) {
      setUnavailableReason(null);
      reportUnavailable(null);
    }
    setSnapshotAgeMinutes(
      info?.classification === 'uncertain' || info?.timestamp == null
        ? null
        : Math.max(0, Math.floor((Date.now() - info.timestamp) / 60_000)),
    );
    setVerificationStatus(info ? 'ready' : 'error');
  }, [reportUnavailable]);
  const handleAvailabilityChange = useCallback((available: boolean, reason?: string) => {
    const nextReason = available ? null : reason ?? 'La imagen de la cámara no está disponible.';
    setUnavailableReason(nextReason);
    reportUnavailable(nextReason);
    if (available) {
      setSnapshot(null);
      setSnapshotAgeMinutes(null);
      setVerificationStatus('verifying');
    }
  }, [reportUnavailable]);
  const snapshotFreshness: CameraFreshness = {
    ageMinutes: snapshotAgeMinutes,
    capturedAt: snapshot?.timestamp ?? null,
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
  };
  const unavailable = Boolean(unavailableReason) || snapshotFreshness.outOfService;

  return (
    <div hidden={unavailable} className="bg-gray-800 rounded-lg shadow-md overflow-hidden">
      <ImageFreshness
        {...snapshotFreshness}
        freshUntilMinutes={webcam.refreshInterval + webcam.delayTime}
        titleCategory="camera"
        title={title}
        href={href}
        linkLabel={linkLabel}
        prefetch={prefetch}
        refreshInterval={webcam.refreshInterval}
        delayTime={webcam.delayTime}
        verificationStatus={verificationStatus}
        forceUnavailable={unavailable}
        hiddenReason={unavailable ? 'La cámara está fuera de servicio.' : undefined}
      >
        <WebcamImage
          webcam={webcam}
          className="max-w-full h-auto cursor-pointer"
          onSnapshot={handleSnapshot}
          onAvailabilityChange={handleAvailabilityChange}
        />
      </ImageFreshness>
    </div>
  );
};

export default WebcamCard;