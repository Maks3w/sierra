import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import RoadIncidentNotifications from './RoadIncidentNotifications';
import type {RoadTrafficSnapshotItem} from '@/lib/dgt/roadIncidents';

const {refreshMock, pathnameMock, notificationsEnabledMock} = vi.hoisted(() => ({
  refreshMock: vi.fn(),
  pathnameMock: vi.fn(() => '/'),
  notificationsEnabledMock: vi.fn(() => 'true' as string | null),
}));

vi.mock('next/navigation', () => ({
  usePathname: pathnameMock,
  useRouter: () => ({refresh: refreshMock}),
  useSearchParams: () => ({
    get: (name: string) => name === 'notifications' ? notificationsEnabledMock() : null,
  }),
}));

const notifications: Array<{
  title: string;
  options?: NotificationOptions & {image?: string};
}> = [];
const originalVisibilityState = Object.getOwnPropertyDescriptor(document, 'visibilityState');
const originalSecureContext = Object.getOwnPropertyDescriptor(window, 'isSecureContext');

class MockNotification {
  static permission: NotificationPermission = 'default';

  static async requestPermission(): Promise<NotificationPermission> {
    MockNotification.permission = 'granted';
    return 'granted';
  }

  onclick: ((event: Event) => void) | null = null;

  constructor(title: string, options?: NotificationOptions) {
    notifications.push({title, options});
  }

  close() {}
}

describe('RoadIncidentNotifications', () => {
  let hasFocus: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    notifications.length = 0;
    refreshMock.mockReset();
    pathnameMock.mockReturnValue('/');
    notificationsEnabledMock.mockReturnValue('true');
    MockNotification.permission = 'default';
    vi.stubGlobal('Notification', MockNotification);
    Object.defineProperty(window, 'isSecureContext', {configurable: true, value: true});
    Object.defineProperty(document, 'visibilityState', {configurable: true, value: 'visible'});
    hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    if (originalVisibilityState) {
      Object.defineProperty(document, 'visibilityState', originalVisibilityState);
    } else {
      Reflect.deleteProperty(document, 'visibilityState');
    }
    if (originalSecureContext) {
      Object.defineProperty(window, 'isSecureContext', originalSecureContext);
    } else {
      Reflect.deleteProperty(window, 'isSecureContext');
    }
  });

  it('reports new, removed, and updated road items in background after activation', async () => {
    const initialSnapshot: RoadTrafficSnapshotItem[] = [
      {
        id: 'incident:existing',
        type: 'incident',
        title: 'Otras incidencias - CL-601',
        details: 'PK 7.5 · Vehículo detenido',
        fingerprint: 'incident-before',
      },
      {
        id: 'pmv:removed',
        type: 'pmv',
        title: 'PMV - CL-601 · PK 7.8',
        details: 'ATENCIÓN DESVÍO',
        fingerprint: 'pmv-before',
        icons: ['P31I'],
      },
      {
        id: 'pmv:updated',
        type: 'pmv',
        title: 'PMV - CL-601 · PK 8.2',
        details: 'OBRAS',
        fingerprint: 'pmv-before-update',
      },
    ];
    const currentSnapshot: RoadTrafficSnapshotItem[] = [
      {
        ...initialSnapshot[0],
        details: 'PK 7.5 · Vehículo detenido · Sentido creciente',
        fingerprint: 'incident-after',
      },
      {
        id: 'incident:new',
        type: 'incident',
        title: 'Obras - M-601',
        details: 'PK 12 · Carril cortado',
        fingerprint: 'new-incident',
      },
      {
        id: 'pmv:new',
        type: 'pmv',
        title: 'PMV - M-601 · PK 12.4',
        details: 'NIEVE',
        fingerprint: 'new-pmv',
        icons: ['S118', 'NIEVE'],
      },
      {
        id: 'pmv:updated',
        type: 'pmv',
        title: 'PMV - CL-601 · PK 8.2',
        details: 'DESVÍO',
        fingerprint: 'pmv-after-update',
      },
    ];
    const fetchMock = vi.fn().mockImplementation(async () => (
      new Response(JSON.stringify(currentSnapshot))
    ));
    vi.stubGlobal('fetch', fetchMock);

    render(<RoadIncidentNotifications initialSnapshot={initialSnapshot}/>);

    fireEvent.click(screen.getByRole('button', {name: 'Activar avisos'}));
    await waitFor(() => {
      expect(screen.queryByRole('button', {name: 'Activar avisos'})).toBeNull();
    });
    expect(notifications).toHaveLength(0);
    expect(fetch).not.toHaveBeenCalled();

    Object.defineProperty(document, 'visibilityState', {configurable: true, value: 'hidden'});
    hasFocus.mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));

    await waitFor(() => expect(notifications).toHaveLength(5));
    expect(notifications.map(({title}) => title)).toEqual([
      'Incidencia actualizada',
      'Nueva incidencia',
      'Nuevo PMV',
      'PMV actualizado',
      'PMV desaparecido',
    ]);
    expect(notifications[0].options?.body).toContain('Otras incidencias - CL-601');
    expect(notifications[1].options?.body).toContain('Obras - M-601');
    expect(notifications[2].options?.body).toBe('M-601 · PK 12.4\nNIEVE');
    expect(notifications[2].options?.body).not.toContain('S118');
    expect(notifications[2].options?.image).toBe(
      'http://localhost:3000/api/roads/traffic-snapshot/image?icons=S118,NIEVE',
    );
    expect(notifications[3].options?.body).toBe('CL-601 · PK 8.2\nDESVÍO');
    expect(notifications[4].options?.body).toBe('CL-601 · PK 7.8\nATENCIÓN DESVÍO');
    expect(notifications[4].options?.image).toBe(
      'http://localhost:3000/api/roads/traffic-snapshot/image?icons=P31I',
    );
    expect(fetch).toHaveBeenCalledWith('/api/roads/traffic-snapshot', {cache: 'no-store'});

    document.dispatchEvent(new Event('visibilitychange'));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(notifications).toHaveLength(5);
  });

  it('loads a baseline when mounted globally without a page-provided snapshot', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify([]))));

    render(<RoadIncidentNotifications/>);
    fireEvent.click(screen.getByRole('button', {name: 'Activar avisos'}));

    await waitFor(() => expect(fetch).toHaveBeenCalledWith(
      '/api/roads/traffic-snapshot',
      {cache: 'no-store'},
    ));
    expect(notifications).toHaveLength(0);
  });

  it('does not expose or run notifications unless the query flag is true', async () => {
    notificationsEnabledMock.mockReturnValue('false');
    MockNotification.permission = 'granted';
    vi.stubGlobal('fetch', vi.fn());

    render(<RoadIncidentNotifications/>);

    expect(screen.queryByRole('button', {name: 'Activar avisos'})).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('refreshes /roads when visible traffic changes are detected', async () => {
    MockNotification.permission = 'granted';
    pathnameMock.mockReturnValue('/roads');
    const initialSnapshot: RoadTrafficSnapshotItem[] = [{
      id: 'incident:existing',
      type: 'incident',
      title: 'Otras incidencias - CL-601',
      details: 'PK 7.5 · Vehículo detenido',
      fingerprint: 'incident-before',
    }];
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify([
      {
        ...initialSnapshot[0],
        details: 'PK 7.5 · Vehículo detenido · Sentido creciente',
        fingerprint: 'incident-after',
      },
    ]))));

    render(<RoadIncidentNotifications initialSnapshot={initialSnapshot}/>);

    await waitFor(() => expect(refreshMock).toHaveBeenCalledOnce());
    expect(notifications).toHaveLength(0);
    expect(fetch).toHaveBeenCalledWith(
      '/api/roads/traffic-snapshot',
      {cache: 'no-store'},
    );
  });
});
