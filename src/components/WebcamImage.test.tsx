import {afterEach, beforeEach, describe, it, expect, vi} from 'vitest';
import {act, fireEvent, render, screen} from '@testing-library/react';
import {renderToString} from 'react-dom/server';
import WebcamImage from './WebcamImage';
import { Webcam } from '@/types/Places';
import type {CameraTimestampInfo} from '@/lib/webcams/cameraTimestamp';
import type {CameraRefreshAttempt} from '@/types/Places';

const mockWebcam: Webcam = {
  name: 'Test Webcam',
  url: 'https://meteocercedilla.com/webcams/webcamoeste.jpg',
  providerName: 'Test Provider',
  providerImage: 'My image',
};

const mockDirectWebcam: Webcam = {
  name: 'Test Direct Webcam',
  url: 'https://etraffic.dgt.es/camarasEtraffic/1016.jpg',
  providerName: 'DGT',
  providerImage: 'Direct camera',
};

const mockWebcamWithProxy: Webcam = {
  name: 'Test Webcam with Proxy',
  url: 'https://meteosierra.com/cams/telegrafo/webcam.jpg',
  providerName: 'Test Provider',
  providerImage: 'My image with proxy',
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2023-01-01T00:00:00Z'));
  let objectUrlIndex = 0;
  vi.stubGlobal('fetch', vi.fn().mockImplementation((_input: RequestInfo | URL, options?: RequestInit) => (
    Promise.resolve(options?.method === 'POST'
      ? {
        ok: true,
        json: vi.fn().mockResolvedValue({
          timestamp: 1672531200000,
          source: 'ocr',
          classification: 'assessed',
          uncertaintyReason: null,
          ocrReading: '01/01/2023 00:00:00',
        }),
      }
      : {
        ok: true,
        headers: new Headers(),
        blob: vi.fn().mockResolvedValue(new Blob(['camera image'], {type: 'image/jpeg'})),
      })
  )));
  const MockURL = class extends URL {
    static createObjectURL = vi.fn((_blob: Blob) => `blob:camera-snapshot-${++objectUrlIndex}`);
    static revokeObjectURL = vi.fn();
  };
  vi.stubGlobal('URL', MockURL);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const renderWithInitialRefresh = async (
  webcam: Webcam,
  onSnapshot?: (info: CameraTimestampInfo | null, pending: boolean) => void,
  onAvailabilityChange?: (available: boolean, reason?: string) => void,
  onRefreshAttempt?: (attempt: CameraRefreshAttempt) => void,
) => {
  const result = render(
    <WebcamImage
      webcam={webcam}
      onSnapshot={onSnapshot}
      onAvailabilityChange={onAvailabilityChange}
      onRefreshAttempt={onRefreshAttempt}
    />,
  );
  await act(async () => {
    vi.advanceTimersByTime(0);
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
  return result;
};

describe('WebcamImage', () => {
  it('renders stable image URLs on the server', () => {
    const firstRender = renderToString(
      <>
        <WebcamImage webcam={mockWebcam} />
        <WebcamImage webcam={mockWebcamWithProxy} />
      </>
    );

    vi.setSystemTime(new Date('2023-01-01T00:01:00Z'));
    const secondRender = renderToString(
      <>
        <WebcamImage webcam={mockWebcam} />
        <WebcamImage webcam={mockWebcamWithProxy} />
      </>
    );

    expect(secondRender).toBe(firstRender);
  });

  it('shows loading state initially', () => {
    const {container} = render(<WebcamImage webcam={mockWebcam}/>);
    expect(screen.getByTestId('webcam_image-loader')).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
    expect(container.firstChild).toMatchSnapshot();
  });

  it('loads opted-in webcams directly while timestamp analysis runs in parallel', async () => {
    const onSnapshot = vi.fn();
    const onAvailabilityChange = vi.fn();
    const onRefreshAttempt = vi.fn();
    let resolveAnalysis!: (response: Response) => void;
    const analysisResponse = new Promise<Response>((resolve) => {
      resolveAnalysis = resolve;
    });
    vi.mocked(fetch).mockImplementation((input: RequestInfo | URL) => (
      String(input).startsWith('/cameraTimestamp?')
        ? analysisResponse
        : Promise.reject(new Error(`Unexpected request: ${String(input)}`))
    ));

    await renderWithInitialRefresh(
      mockDirectWebcam,
      onSnapshot,
      onAvailabilityChange,
      onRefreshAttempt,
    );

    const image = screen.getByRole('img');
    const imageUrl = new URL(image.getAttribute('src')!);
    expect(imageUrl.origin + imageUrl.pathname).toBe(mockDirectWebcam.url);
    expect(imageUrl.searchParams.has('t')).toBe(true);
    expect(vi.mocked(fetch)).toHaveBeenCalledWith(
      expect.stringContaining('/cameraTimestamp?url='),
      expect.objectContaining({method: 'POST', cache: 'no-store'}),
    );
    expect(vi.mocked(fetch).mock.calls.some(([input]) => (
      String(input).startsWith('/cameraSnapshot?')
    ))).toBe(false);
    expect(onSnapshot).toHaveBeenLastCalledWith(null, true);

    await act(async () => {
      fireEvent.load(image);
    });
    expect(onAvailabilityChange).toHaveBeenLastCalledWith(true);
    expect(onSnapshot).toHaveBeenLastCalledWith(null, true);

    resolveAnalysis({
      ok: true,
      json: async () => ({
        timestamp: 1672531200000,
        source: 'ocr',
        classification: 'assessed',
        uncertaintyReason: null,
        ocrReading: '01/01/2023 00:00:00',
      }),
    } as Response);
    await act(async () => {
      await analysisResponse;
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onSnapshot).toHaveBeenLastCalledWith(
      expect.objectContaining({timestamp: 1672531200000, source: 'ocr'}),
      false,
    );
    expect(onRefreshAttempt).toHaveBeenLastCalledWith(expect.objectContaining({result: 'checked'}));
  });

  it('falls back to the snapshot and Blob verification when a direct image fails', async () => {
    const onSnapshot = vi.fn();
    let snapshotVerificationCount = 0;
    vi.mocked(fetch).mockImplementation((input: RequestInfo | URL, options?: RequestInit) => {
      const requestUrl = String(input);
      if (requestUrl.startsWith('/cameraTimestamp?')) {
        return new Promise<Response>((_resolve, reject) => {
          options?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          }, {once: true});
        });
      }
      if (options?.method === 'POST') {
        snapshotVerificationCount += 1;
        return Promise.resolve({
          ok: true,
          json: async () => ({
            timestamp: 1672531200000,
            source: 'ocr',
            classification: 'assessed',
            uncertaintyReason: null,
            ocrReading: '01/01/2023 00:00:00',
          }),
        } as Response);
      }
      return Promise.resolve({
        ok: true,
        headers: new Headers({'x-camera-last-modified': 'Wed, 31 Dec 2026 15:20:00 GMT'}),
        blob: async () => new Blob(['proxy camera image'], {type: 'image/jpeg'}),
      } as Response);
    });

    await renderWithInitialRefresh(mockDirectWebcam, onSnapshot);
    const directImage = screen.getByRole('img');
    await act(async () => {
      fireEvent.error(directImage);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    const fallbackImage = screen.getByRole('img');
    expect(fallbackImage.getAttribute('src')).toMatch(/^blob:camera-snapshot-/);
    expect(vi.mocked(fetch)).toHaveBeenCalledWith(
      expect.stringContaining('/cameraSnapshot?url='),
      expect.objectContaining({cache: 'no-store'}),
    );

    await act(async () => {
      fireEvent.load(fallbackImage);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(snapshotVerificationCount).toBe(1);
    expect(vi.mocked(fetch)).toHaveBeenCalledWith(
      expect.stringContaining('/cameraSnapshot?url='),
      expect.objectContaining({method: 'POST', body: expect.any(Blob)}),
    );
    const snapshotVerification = vi.mocked(fetch).mock.calls.find(([input, options]) => (
      String(input).startsWith('/cameraSnapshot?') && options?.method === 'POST'
    ));
    expect(new Headers(snapshotVerification?.[1]?.headers).get('x-camera-last-modified'))
      .toBe('Wed, 31 Dec 2026 15:20:00 GMT');
    expect(onSnapshot).toHaveBeenLastCalledWith(
      expect.objectContaining({timestamp: 1672531200000}),
      false,
    );
  });

  it('ignores a direct analysis response after a newer refresh aborts it', async () => {
    const onSnapshot = vi.fn();
    const resolveAnalysis: ((response: Response) => void)[] = [];
    vi.mocked(fetch).mockImplementation((input: RequestInfo | URL) => (
      String(input).startsWith('/cameraTimestamp?')
        ? new Promise<Response>((resolve) => resolveAnalysis.push(resolve))
        : Promise.reject(new Error(`Unexpected request: ${String(input)}`))
    ));

    await renderWithInitialRefresh(mockDirectWebcam, onSnapshot);
    const firstRequestSignal = vi.mocked(fetch).mock.calls[0][1]?.signal as AbortSignal;
    const firstImageUrl = screen.getByRole('img').getAttribute('src');

    await act(async () => {
      vi.advanceTimersByTime(5 * 60_000);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    const currentImage = screen.getByRole('img');
    expect(currentImage.getAttribute('src')).not.toBe(firstImageUrl);
    expect(firstRequestSignal.aborted).toBe(true);
    expect(resolveAnalysis).toHaveLength(2);

    await act(async () => {
      fireEvent.load(currentImage);
      resolveAnalysis[0]({
        ok: true,
        json: async () => ({timestamp: 1672531200000, source: 'ocr'}),
      } as Response);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(onSnapshot).not.toHaveBeenCalledWith(
      expect.objectContaining({timestamp: 1672531200000}),
      false,
    );

    resolveAnalysis[1]({
      ok: true,
      json: async () => ({
        timestamp: 1672531260000,
        source: 'ocr',
        classification: 'assessed',
        uncertaintyReason: null,
        ocrReading: '01/01/2023 00:01:00',
      }),
    } as Response);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(onSnapshot).toHaveBeenLastCalledWith(
      expect.objectContaining({timestamp: 1672531260000}),
      false,
    );
  });

  it('does not restart the refresh timer when callback identities change', async () => {
    const firstSnapshotHandler = vi.fn();
    const firstAvailabilityHandler = vi.fn();
    const {rerender} = await renderWithInitialRefresh(
      mockWebcam,
      firstSnapshotHandler,
      firstAvailabilityHandler,
    );

    expect(vi.mocked(fetch).mock.calls.filter(([, options]) => options?.method !== 'POST')).toHaveLength(1);

    rerender(
      <WebcamImage
        webcam={mockWebcam}
        onSnapshot={vi.fn()}
        onAvailabilityChange={vi.fn()}
      />,
    );
    await act(async () => {
      vi.advanceTimersByTime(0);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(vi.mocked(fetch).mock.calls.filter(([, options]) => options?.method !== 'POST')).toHaveLength(1);
  });

  it('handles image error after receiving the snapshot', async () => {
    const onAvailabilityChange = vi.fn();
    await renderWithInitialRefresh(mockWebcam, undefined, onAvailabilityChange);
    const image = screen.getByAltText(`${mockWebcam.providerName} - ${mockWebcam.providerImage}`);

    fireEvent.error(image);
    const component = screen.getByTestId("webcam-image");
    expect(screen.getByRole('alert').textContent)
      .toBe('No se pudo cargar la imagen de esta cámara. Motivo: el navegador no ha podido descargarla o interpretarla.');
    expect(onAvailabilityChange).toHaveBeenLastCalledWith(false, 'El navegador no pudo interpretar la imagen recibida.');
    expect(component).toMatchSnapshot();
  });

  it('does not classify a failed timestamp OCR as an unavailable image', async () => {
    const onSnapshot = vi.fn();
    const onAvailabilityChange = vi.fn();
    vi.mocked(fetch).mockImplementation((_input: RequestInfo | URL, options?: RequestInit) => {
      const response = options?.method === 'POST'
        ? {ok: true, json: async () => null}
        : {
          ok: true,
          headers: new Headers(),
          blob: async () => new Blob(['camera image'], {type: 'image/jpeg'}),
        };
      return Promise.resolve(response as unknown as Response);
    });

    const {unmount} = render(
      <WebcamImage
        webcam={mockWebcam}
        onSnapshot={onSnapshot}
        onAvailabilityChange={onAvailabilityChange}
      />,
    );
    await act(async () => {
      vi.advanceTimersByTime(0);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    await act(async () => {
      fireEvent.load(screen.getByRole('img'));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onSnapshot).toHaveBeenLastCalledWith(null, false);
    expect(onAvailabilityChange).toHaveBeenCalledWith(true);
    expect(onAvailabilityChange).not.toHaveBeenCalledWith(false, expect.anything());
    unmount();
  });

  it('shows the image while verification is pending and publishes its timestamp afterward', async () => {
    const onSnapshot = vi.fn();
    const onRefreshAttempt = vi.fn();
    await renderWithInitialRefresh(mockWebcam, onSnapshot, undefined, onRefreshAttempt);

    expect(onSnapshot).toHaveBeenLastCalledWith(null, true);
    expect(onRefreshAttempt).toHaveBeenLastCalledWith(expect.objectContaining({result: 'pending'}));
    const image = screen.getByRole('img');
    expect(onSnapshot).not.toHaveBeenCalledWith(
      expect.objectContaining({timestamp: 1672531200000}),
      false,
    );

    let resolveVerification!: (response: Response) => void;
    const verificationResponse = new Promise<Response>((resolve) => {
      resolveVerification = resolve;
    });
    vi.mocked(fetch).mockImplementation((_input: RequestInfo | URL, options?: RequestInit) => (
      options?.method === 'POST'
        ? verificationResponse
        : Promise.resolve({
          ok: true,
          headers: new Headers(),
          blob: vi.fn().mockResolvedValue(new Blob(['camera image'], {type: 'image/jpeg'})),
        } as unknown as Response)
    ));

    await act(async () => {
      fireEvent.load(image);
    });
    expect(screen.getByRole('img')).toBeTruthy();
    expect(vi.mocked(fetch)).toHaveBeenCalledWith(
      expect.stringContaining('/cameraSnapshot?url='),
      expect.objectContaining({method: 'POST', body: expect.any(Blob)}),
    );
    expect(onSnapshot).toHaveBeenLastCalledWith(null, true);

    resolveVerification({
      ok: true,
      json: async () => ({
        timestamp: 1672531200000,
        source: 'ocr',
        classification: 'assessed',
        uncertaintyReason: null,
        ocrReading: '01/01/2023 00:00:00',
      }),
    } as Response);
    await act(async () => {
      await verificationResponse;
      await Promise.resolve();
    });
    expect(onSnapshot).toHaveBeenLastCalledWith(
      expect.objectContaining({timestamp: 1672531200000, source: 'ocr'}),
      false,
    );
    expect(onRefreshAttempt).toHaveBeenLastCalledWith(expect.objectContaining({result: 'checked'}));
  });

  it('refreshes immediately after the tab becomes visible when the timer is overdue', async () => {
    const onRefreshAttempt = vi.fn();
    render(
      <WebcamImage webcam={mockWebcam} onRefreshAttempt={onRefreshAttempt}/>,
    );

    await act(async () => {
      vi.advanceTimersByTime(0);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(vi.mocked(fetch).mock.calls.filter(([, options]) => options?.method !== 'POST')).toHaveLength(1);

    const visibilityDescriptor = Object.getOwnPropertyDescriptor(document, 'visibilityState');
    Object.defineProperty(document, 'visibilityState', {configurable: true, value: 'hidden'});
    await act(async () => {
      vi.advanceTimersByTime(7 * 60 * 1000);
    });
    expect(vi.mocked(fetch).mock.calls.filter(([, options]) => options?.method !== 'POST')).toHaveLength(1);

    Object.defineProperty(document, 'visibilityState', {configurable: true, value: 'visible'});
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(vi.mocked(fetch).mock.calls.filter(([, options]) => options?.method !== 'POST')).toHaveLength(2);
    expect(onRefreshAttempt).toHaveBeenLastCalledWith(expect.objectContaining({
      scheduledAt: Date.parse('2023-01-01T00:05:00.000Z'),
      startedAt: Date.parse('2023-01-01T00:07:00.000Z'),
      result: 'pending',
    }));
    if (visibilityDescriptor) {
      Object.defineProperty(document, 'visibilityState', visibilityDescriptor);
    }
  });

  it('reports an unchanged result when the provider returns the same verified capture', async () => {
    const onSnapshot = vi.fn();
    const onRefreshAttempt = vi.fn();
    await renderWithInitialRefresh(mockWebcam, onSnapshot, undefined, onRefreshAttempt);

    await act(async () => {
      fireEvent.load(screen.getByRole('img'));
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(onRefreshAttempt).toHaveBeenLastCalledWith(expect.objectContaining({result: 'checked'}));

    await act(async () => {
      vi.advanceTimersByTime(5 * 60_000);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    await act(async () => {
      fireEvent.load(screen.getByRole('img'));
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onRefreshAttempt).toHaveBeenLastCalledWith(expect.objectContaining({result: 'unchanged'}));
  });

  it('does not request OCR when verification is disabled', async () => {
    render(<WebcamImage webcam={mockWebcam} verifyTimestamp={false}/>);
    await act(async () => {
      vi.advanceTimersByTime(0);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    await act(async () => {
      fireEvent.load(screen.getByRole('img'));
    });

    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(fetch).mock.calls[0][1]?.method).toBeUndefined();
  });

  it('ignores a verification response when a newer image has replaced it', async () => {
    const onSnapshot = vi.fn();
    await renderWithInitialRefresh(mockWebcam, onSnapshot);
    let resolveOldVerification!: (response: Response) => void;
    const oldVerification = new Promise<Response>((resolve) => {
      resolveOldVerification = resolve;
    });
    let verificationCount = 0;
    vi.mocked(fetch).mockImplementation((_input: RequestInfo | URL, options?: RequestInit) => {
      if (options?.method === 'POST') {
        verificationCount += 1;
        return verificationCount === 1
          ? oldVerification
          : Promise.resolve({
            ok: true,
            json: async () => ({timestamp: 1672531260000, source: 'ocr'}),
          } as Response);
      }

      return Promise.resolve({
        ok: true,
        headers: new Headers(),
        blob: async () => new Blob(['new camera image'], {type: 'image/jpeg'}),
      } as unknown as Response);
    });

    await act(async () => {
      fireEvent.load(screen.getByRole('img'));
    });

    await act(async () => {
      vi.advanceTimersByTime(5 * 60 * 1000);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });
    await act(async () => {
      fireEvent.load(screen.getByRole('img'));
    });

    resolveOldVerification({
      ok: true,
      json: async () => ({timestamp: 1672531200000, source: 'ocr'}),
    } as Response);
    await act(async () => {
      await oldVerification;
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onSnapshot).not.toHaveBeenCalledWith(
      expect.objectContaining({timestamp: 1672531200000}),
      false,
    );
    expect(onSnapshot).toHaveBeenLastCalledWith(
      expect.objectContaining({timestamp: 1672531260000}),
      false,
    );
  });

  it('does not refresh before its interval when a new equal webcam object is passed', async () => {
    const {rerender} = await renderWithInitialRefresh(mockWebcam);
    const image = screen.getByRole('img') as HTMLImageElement;
    const initialSrc = image.getAttribute('src');

    act(() => vi.advanceTimersByTime(30_000));
    rerender(<WebcamImage webcam={{...mockWebcam}} />);
    act(() => vi.advanceTimersByTime(1000));
    expect(image.getAttribute('src')).toBe(initialSrc);

    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('uses the snapshot endpoint for providers not opted into parallel direct loading', async () => {
    await renderWithInitialRefresh(mockWebcam);

    const [requestUrl, options] = vi.mocked(fetch).mock.calls[0];
    const request = new URL(String(requestUrl), 'http://localhost');
    expect(request.pathname).toBe('/cameraSnapshot');
    expect(request.searchParams.get('url')).toBe(mockWebcam.url);
    expect(options).toEqual(expect.objectContaining({cache: 'no-store'}));
  });

  it('uses the same snapshot endpoint for cameras with provider headers', async () => {
    await renderWithInitialRefresh(mockWebcamWithProxy);

    const requestUrl = String(vi.mocked(fetch).mock.calls[0][0]);
    expect(new URL(requestUrl, 'http://localhost').searchParams.get('url')).toBe(mockWebcamWithProxy.url);
  });
})
