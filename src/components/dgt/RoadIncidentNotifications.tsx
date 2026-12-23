'use client';

import {useEffect, useRef, useState, useSyncExternalStore} from 'react';
import {usePathname, useRouter, useSearchParams} from 'next/navigation';
import type {RoadTrafficSnapshotItem} from '@/lib/dgt/roadIncidents';

const POLL_INTERVAL = 60_000;
const NOTIFICATION_PERMISSION_CHANGE = 'dgt-road-notification-permission-change';

const isPageInBackground = () => (
  document.visibilityState === 'hidden' || !document.hasFocus()
);

const getNotificationPermission = (): NotificationPermission | 'unsupported' => {
  if (typeof window === 'undefined') return 'default';
  if (!window.isSecureContext || typeof window.Notification === 'undefined') return 'unsupported';
  return window.Notification.permission;
};

const subscribeToNotificationPermission = (callback: () => void) => {
  window.addEventListener(NOTIFICATION_PERMISSION_CHANGE, callback);
  return () => window.removeEventListener(NOTIFICATION_PERMISSION_CHANGE, callback);
};

const publishNotificationPermissionChange = () => {
  window.dispatchEvent(new Event(NOTIFICATION_PERMISSION_CHANGE));
};

type TrafficChangeKind = 'new' | 'removed' | 'updated';

interface TrafficChange {
  kind: TrafficChangeKind;
  item: RoadTrafficSnapshotItem;
}

type TrafficNotificationOptions = NotificationOptions & {image?: string};

const showNotification = (title: string, body: string, tag: string, image?: string) => {
  const options: TrafficNotificationOptions = {
    body,
    tag,
    ...(image ? {image: new URL(image, window.location.href).toString()} : {}),
  };
  const notification = new window.Notification(title, options);
  notification.onclick = () => {
    window.focus();
    notification.close();
  };
};

const getTrafficChangeTitle = ({kind, item}: TrafficChange): string => {
  const labels: Record<TrafficChangeKind, {incident: string; pmv: string}> = {
    new: {incident: 'Nueva incidencia', pmv: 'Nuevo PMV'},
    removed: {incident: 'Incidencia desaparecida', pmv: 'PMV desaparecido'},
    updated: {incident: 'Incidencia actualizada', pmv: 'PMV actualizado'},
  };

  return labels[kind][item.type];
};

const getTrafficChangeLabel = ({kind, item}: TrafficChange): string => {
  if (item.type === 'pmv') {
    const location = item.title.replace(/^PMV - /, '');
    return `${location}${item.details ? `\n${item.details}` : ''}`;
  }
  return `${getTrafficChangeTitle({kind, item})}: ${item.title}${item.details ? ` — ${item.details}` : ''}`;
};

const isRoadTrafficSnapshotItem = (value: unknown): value is RoadTrafficSnapshotItem => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;

  const item = value as Record<string, unknown>;
  return typeof item.id === 'string'
    && (item.type === 'incident' || item.type === 'pmv')
    && typeof item.title === 'string'
    && typeof item.details === 'string'
    && typeof item.fingerprint === 'string'
    && (item.icons === undefined
      || (Array.isArray(item.icons) && item.icons.every((icon) => typeof icon === 'string')));
};

interface RoadIncidentNotificationsProps {
  initialSnapshot?: RoadTrafficSnapshotItem[];
}

export default function RoadIncidentNotifications({
  initialSnapshot,
}: RoadIncidentNotificationsProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const notificationsEnabled = searchParams.get('notifications') === 'true';
  const permission = useSyncExternalStore(
    subscribeToNotificationPermission,
    getNotificationPermission,
    () => 'default',
  );
  const [error, setError] = useState<string | null>(null);
  const previousSnapshot = useRef(
    initialSnapshot ? new Map(initialSnapshot.map((item) => [item.id, item])) : null,
  );

  useEffect(() => {
    if (!notificationsEnabled || permission !== 'granted') return;

    let checking = false;
    let mounted = true;

    const checkForTrafficChanges = async () => {
      const shouldCheck = isPageInBackground() || pathname === '/roads';
      if ((previousSnapshot.current && !shouldCheck) || checking) return;

      checking = true;
      try {
        const response = await fetch('/api/roads/traffic-snapshot', {cache: 'no-store'});
        if (!response.ok) {
          throw new Error(`Traffic snapshot failed with status ${response.status}`);
        }

        const payload: unknown = await response.json();
        if (!Array.isArray(payload) || !payload.every(isRoadTrafficSnapshotItem)) {
          throw new Error('Traffic snapshot returned invalid data');
        }

        const nextSnapshot = new Map(payload.map((item) => [item.id, item]));
        const previousItems = previousSnapshot.current;
        previousSnapshot.current = nextSnapshot;
        if (!previousItems) {
          if (mounted) setError(null);
          return;
        }

        const changes: TrafficChange[] = [];

        for (const item of payload) {
          const previous = previousItems.get(item.id);
          if (!previous) {
            changes.push({kind: 'new', item});
          } else if (previous.fingerprint !== item.fingerprint) {
            changes.push({kind: 'updated', item});
          }
        }

        for (const previous of previousItems.values()) {
          if (!nextSnapshot.has(previous.id)) {
            changes.push({kind: 'removed', item: previous});
          }
        }

        if (mounted && changes.length > 0) {
          if (pathname === '/roads') {
            router.refresh();
          }

          if (isPageInBackground() && window.Notification.permission === 'granted') {
            for (const change of changes) {
              const icons = change.item.type === 'pmv' ? change.item.icons ?? [] : [];
              const image = icons.length > 0
                ? `/api/roads/traffic-snapshot/image?icons=${icons.map(encodeURIComponent).join(',')}`
                : undefined;

              showNotification(
                getTrafficChangeTitle(change),
                getTrafficChangeLabel(change),
                `roads:${change.kind}:${change.item.id}`,
                image,
              );
            }
          }
        }

        if (mounted) setError(null);
      } catch {
        if (mounted) {
          setError('No se pudieron comprobar las incidencias y los PMV; se reintentará en un minuto.');
        }
      } finally {
        checking = false;
      }
    };

    const handleVisibilityChange = () => {
      if (!previousSnapshot.current || isPageInBackground() || pathname === '/roads') {
        void checkForTrafficChanges();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleVisibilityChange);
    window.addEventListener('focus', handleVisibilityChange);
    const interval = window.setInterval(() => {
      void checkForTrafficChanges();
    }, POLL_INTERVAL);

    if (!previousSnapshot.current || isPageInBackground() || pathname === '/roads') {
      void checkForTrafficChanges();
    }

    return () => {
      mounted = false;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleVisibilityChange);
      window.removeEventListener('focus', handleVisibilityChange);
      window.clearInterval(interval);
    };
  }, [notificationsEnabled, permission, pathname, router]);

  const requestPermission = async () => {
    if (!window.isSecureContext || typeof window.Notification === 'undefined') {
      return;
    }

    try {
      await window.Notification.requestPermission();
      publishNotificationPermissionChange();
    } catch {
      setError('No se pudo solicitar permiso para mostrar notificaciones.');
    }
  };

  if (!notificationsEnabled || (permission === 'granted' && !error)) return null;

  return (
    <div className="mb-4 rounded-lg bg-gray-800 p-4 text-white">
      {permission === 'denied' ? (
        <p role="status">Las notificaciones están bloqueadas. Puedes permitirlas en los ajustes del navegador.</p>
      ) : permission === 'unsupported' ? (
        <p role="status">Este navegador no admite notificaciones en segundo plano.</p>
      ) : (
        <>
          <p>Activa avisos de cambios en incidencias y PMV cuando esta página esté en segundo plano.</p>
          <button
            className="mt-3 rounded bg-blue-700 px-3 py-2 font-semibold hover:bg-blue-600"
            onClick={requestPermission}
            type="button"
          >
            Activar avisos
          </button>
        </>
      )}
      {error && <p role="alert" className="mt-2 text-red-300">{error}</p>}
    </div>
  );
}
