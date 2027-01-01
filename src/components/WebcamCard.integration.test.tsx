import {act, fireEvent, render, screen, within} from '@testing-library/react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import WebcamCard from './WebcamCard';
import UnavailableItems from './UnavailableItems';
import {UnavailableResourcesProvider} from './UnavailableResources';
import type {CameraTimestampInfo} from '@/lib/webcams/cameraTimestamp';
import type {Webcam} from '@/types/Places';

const webcam: Webcam = {
  name: 'Cámara de prueba',
  providerName: 'Valdesquí',
  providerImage: 'Aparcamiento',
  url: 'https://valdesqui.es/~cam/parkingnew.jpg',
};

const captures: CameraTimestampInfo[] = [
  {
    timestamp: Date.parse('2026-12-31T16:00:00.000Z'),
    source: 'ocr',
    classification: 'assessed',
    uncertaintyReason: null,
    ocrReading: '31/12/2026 17:00:00',
  },
  {
    timestamp: Date.parse('2020-12-31T16:00:00.000Z'),
    source: 'ocr',
    classification: 'uncertain',
    uncertaintyReason: 'single-component',
    ocrReading: '31/12/2020 17:00:00',
  },
  {
    timestamp: null,
    source: null,
    classification: 'assessed',
    uncertaintyReason: null,
    ocrReading: null,
    outOfService: true,
  },
  {
    timestamp: null,
    source: null,
    classification: 'assessed',
    uncertaintyReason: null,
    ocrReading: null,
    outOfService: true,
  },
  {
    timestamp: Date.parse('2026-12-31T16:00:00.000Z'),
    source: 'ocr',
    classification: 'assessed',
    uncertaintyReason: null,
    ocrReading: '31/12/2026 17:00:00',
  },
];

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-31T16:00:00.000Z'));
  let objectUrlIndex = 0;
  let getCount = 0;
  let postCount = 0;
  vi.stubGlobal('fetch', vi.fn(async (_input: RequestInfo | URL, options?: RequestInit) => {
    if (options?.method === 'POST') {
      return {
        ok: true,
        json: async () => captures[postCount++],
      } as Response;
    }

    getCount++;
    return {
      ok: true,
      headers: new Headers(),
      blob: async () => new Blob([`camera image ${getCount}`], {type: 'image/jpeg'}),
    } as Response;
  }));
  class MockURL extends URL {
    static createObjectURL = vi.fn((_blob: Blob) => `blob:camera-snapshot-${++objectUrlIndex}`);
    static revokeObjectURL = vi.fn();
  }
  vi.stubGlobal('URL', MockURL);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const flushPromises = async () => {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
};

const getTimestampAnalysisRequests = () => vi.mocked(fetch).mock.calls.filter(([input, options]) => (
  String(input).startsWith('/cameraTimestamp?') && options?.method === 'POST'
));

describe('WebcamCard and WebcamImage integration', () => {
  it('shows the last refresh attempt and keeps the camera fresh through its configured grace period', async () => {
    vi.mocked(fetch).mockImplementation(async (_input: RequestInfo | URL, options?: RequestInit) => {
      if (options?.method === 'POST') {
        return {
          ok: true,
          json: async () => ({
            timestamp: Date.now() - 10 * 60_000,
            source: 'ocr',
            classification: 'assessed',
            uncertaintyReason: null,
            ocrReading: '31/12/2026 16:50:00',
          } satisfies CameraTimestampInfo),
        } as Response;
      }

      return {
        ok: true,
        headers: new Headers(),
        blob: async () => new Blob(['camera image'], {type: 'image/jpeg'}),
      } as Response;
    });
    const {container} = render(
      <UnavailableResourcesProvider>
        <UnavailableItems/>
        <WebcamCard webcam={webcam} href="/carousel?index=0"/>
      </UnavailableResourcesProvider>,
    );

    await act(async () => {
      vi.advanceTimersByTime(0);
      await flushPromises();
    });
    await act(async () => {
      fireEvent.load(container.querySelector('img')!);
      await flushPromises();
    });

    expect(screen.getByRole('button', {name: /En plazo/})).toBeTruthy();
    fireEvent.click(screen.getByRole('button', {name: /En plazo/}));
    expect(screen.getByText('Gracia del proveedor')).toBeTruthy();
    expect(screen.getByText('5 min')).toBeTruthy();
    expect(screen.getByText('Último intento')).toBeTruthy();
    expect(screen.getByText('31 dic 2026, 17:00:00')).toBeTruthy();
    expect(screen.getByText('Fecha de captura comprobada')).toBeTruthy();
    expect(screen.getByText('Próximo intento')).toBeTruthy();
    expect(screen.getByText('31 dic 2026, 17:05:00')).toBeTruthy();

    await act(async () => {
      vi.advanceTimersByTime(60_000);
    });
    expect(screen.getByRole('button', {name: /Antigua/})).toBeTruthy();
  });

  it('does not reload when OCR completes and keeps refreshing an unavailable card until it recovers', async () => {
    const {container} = render(
      <UnavailableResourcesProvider>
        <UnavailableItems/>
        <WebcamCard webcam={webcam} href="/carousel?index=0"/>
      </UnavailableResourcesProvider>,
    );

    await act(async () => {
      vi.advanceTimersByTime(0);
      await flushPromises();
    });
    expect(container.querySelector('img')?.getAttribute('src')).toContain('/~cam/parkingnew.jpg');
    expect(getTimestampAnalysisRequests()).toHaveLength(1);

    await act(async () => {
      fireEvent.load(container.querySelector('img')!);
      await flushPromises();
    });
    expect(screen.getAllByText('31 dic 2026, 17:00:00')).toHaveLength(2);
    expect(getTimestampAnalysisRequests()).toHaveLength(1);
    expect(vi.mocked(fetch).mock.calls.some(([input]) => String(input).startsWith('/cameraSnapshot?')))
      .toBe(false);

    await act(async () => {
      vi.advanceTimersByTime(5 * 60_000);
      await flushPromises();
    });
    expect(getTimestampAnalysisRequests()).toHaveLength(2);

    await act(async () => {
      fireEvent.load(container.querySelector('img')!);
      await flushPromises();
    });
    expect(container.querySelector('div.bg-gray-800')?.getAttribute('hidden')).toBeNull();
    const uncertainButton = screen.getByRole('button', {
      name: 'Pos. antigua. Posiblemente desactualizada. Consultar detalles.',
    });
    fireEvent.click(uncertainButton);
    expect(screen.getByText('31/12/2020 17:00:00 (OCR)')).toBeTruthy();
    expect(screen.getByText('Antigüedad no verificada')).toBeTruthy();
    expect(screen.queryByText('1 cámara no disponible')).toBeNull();
    expect(container.querySelector('img')).not.toBeNull();

    await act(async () => {
      vi.advanceTimersByTime(5 * 60_000);
      await flushPromises();
    });
    expect(getTimestampAnalysisRequests()).toHaveLength(3);

    await act(async () => {
      fireEvent.load(container.querySelector('img')!);
      await flushPromises();
    });
    const summary = screen.getByText('Recursos no disponibles');
    const unavailable = summary.closest('details')!;
    expect(unavailable.open).toBe(false);
    expect(unavailable.querySelector('div.bg-gray-800')).not.toBeNull();
    fireEvent.click(summary);
    expect(within(unavailable).getByRole('link', {name: 'Ampliar cámara Cámara de prueba'})).toBeTruthy();
    expect(within(unavailable).queryByText(/Motivo:/)).toBeNull();
    expect(getTimestampAnalysisRequests()).toHaveLength(3);

    await act(async () => {
      vi.advanceTimersByTime(0);
      await flushPromises();
    });
    expect(container.querySelector('img')).not.toBeNull();
    expect(getTimestampAnalysisRequests()).toHaveLength(4);

    await act(async () => {
      fireEvent.load(container.querySelector('img')!);
      await flushPromises();
    });
    expect(screen.getByText('Recursos no disponibles')).toBeTruthy();

    await act(async () => {
      vi.advanceTimersByTime(5 * 60_000);
      await flushPromises();
    });
    expect(getTimestampAnalysisRequests()).toHaveLength(5);

    await act(async () => {
      fireEvent.load(container.querySelector('img')!);
      await flushPromises();
    });

    expect(screen.queryByText('1 cámara no disponible')).toBeNull();
  });
});