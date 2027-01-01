import {act, fireEvent, render, screen, within} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import WebcamCard from './WebcamCard';
import UnavailableItems from './UnavailableItems';
import {UnavailableResourcesProvider} from './UnavailableResources';
import type {CameraTimestampInfo} from '@/lib/webcams/cameraTimestamp';
import type {Webcam} from '@/types/Places';

const {notifyAvailabilityMock} = vi.hoisted(() => ({notifyAvailabilityMock: vi.fn()}));

vi.mock('./WebcamImage', () => ({
  default: ({onSnapshot, onAvailabilityChange}: {
    onSnapshot?: (info: CameraTimestampInfo | null, pending: boolean) => void;
    onAvailabilityChange?: (available: boolean, reason?: string) => void;
  }) => {
    notifyAvailabilityMock.mockImplementation((available: boolean, reason?: string) => {
      onAvailabilityChange?.(available, reason);
    });
    return (
      <div>
        <button type="button" onClick={() => onSnapshot?.(null, true)}>Comprobar de nuevo</button>
        <button
          type="button"
          onClick={() => onSnapshot?.({
            timestamp: Date.parse('2026-12-31T15:40:00.000Z'),
            source: 'ocr',
            classification: 'assessed',
            uncertaintyReason: null,
            ocrReading: '31/12/2026 16:40:00',
          }, false)}
        >
          Publicar captura
        </button>
        <button
          type="button"
          onClick={() => onSnapshot?.({
            timestamp: Date.parse('2020-12-31T15:40:00.000Z'),
            source: 'ocr',
            classification: 'uncertain',
            uncertaintyReason: 'single-component',
            ocrReading: '31/12/2020 16:40:00',
          }, false)}
        >
          Publicar lectura dudosa
        </button>
        <button
          type="button"
          onClick={() => onSnapshot?.({
            timestamp: Date.parse('2026-12-31T15:40:00.000Z'),
            source: 'ocr',
            classification: 'assessed',
            uncertaintyReason: null,
            ocrReading: '31/12/2026 16:40:00',
            outOfService: true,
          }, false)}
        >
          Informar fuera de servicio
        </button>
        <button
          type="button"
          onClick={() => onAvailabilityChange?.(false, 'El servidor respondió con HTTP 502.')}
        >
          Falló la descarga
        </button>
        <button type="button" onClick={() => onAvailabilityChange?.(true)}>Recuperar imagen</button>
        <button type="button" onClick={() => onSnapshot?.(null, false)}>Fallo de captura</button>
      </div>
    );
  },
}));

const webcam: Webcam = {
  name: 'Cámara de prueba',
  providerName: 'Valdesquí',
  providerImage: 'Aparcamiento',
  refreshInterval: 5,
  delayTime: 0,
  url: 'https://valdesqui.es/~cam/parkingnew.jpg',
};

describe('WebcamCard', () => {
  it('only exposes the date for the currently loaded image and clears it on refresh or failure', () => {
    render(<WebcamCard webcam={webcam} href="/carousel?index=0"/>);

    expect(screen.getByText('Verificando…')).toBeTruthy();
    expect(screen.queryByText('31 dic 2026, 14:40:00')).toBeNull();

    fireEvent.click(screen.getByText('Publicar captura'));
    expect(screen.getByText('31 dic 2026, 16:40:00')).toBeTruthy();
    expect(screen.queryByText('31 dic 2026, 14:40:00')).toBeNull();

    fireEvent.click(screen.getByText('Comprobar de nuevo'));
    expect(screen.getByText('Verificando…')).toBeTruthy();
    expect(screen.queryByText('31 dic 2026, 16:40:00')).toBeNull();

    fireEvent.click(screen.getByText('Fallo de captura'));
    expect(screen.getByText('Sin verificar')).toBeTruthy();
    expect(screen.queryByText('31 dic 2026, 16:40:00')).toBeNull();
  });

  it('moves an out-of-service camera into the collapsed unavailable section as a card', () => {
    const {container} = render(
      <UnavailableResourcesProvider>
        <UnavailableItems/>
        <WebcamCard webcam={webcam} href="/carousel?index=0"/>
      </UnavailableResourcesProvider>,
    );
    fireEvent.click(screen.getByText('Informar fuera de servicio'));

    expect(screen.getByText('1 cámara no disponible')).toBeTruthy();
    const details = screen.getByText('1 cámara no disponible').closest('details')!;
    expect(details.open).toBe(false);
    fireEvent.click(screen.getByText('1 cámara no disponible'));
    expect(screen.getByRole('link', {name: 'Ampliar cámara Cámara de prueba'})).toBeTruthy();
    expect(within(details).queryByText(/Motivo:/)).toBeNull();

    act(() => notifyAvailabilityMock(true));

    expect(screen.getByText('1 cámara no disponible')).toBeTruthy();
    fireEvent.click(screen.getByText('Publicar captura'));
    expect(screen.queryByText('1 cámara no disponible')).toBeNull();
    expect(container.querySelector('div.bg-gray-800')).not.toBeNull();
  });

  it('keeps an uncertain OCR image visible and does not report it unavailable', () => {
    const {container} = render(
      <UnavailableResourcesProvider>
        <UnavailableItems/>
        <WebcamCard webcam={webcam} href="/carousel?index=0"/>
      </UnavailableResourcesProvider>,
    );

    fireEvent.click(screen.getByText('Publicar lectura dudosa'));

    const card = container.querySelector('div.bg-gray-800') as HTMLDivElement;
    expect(card.hidden).toBe(false);
    expect(screen.getByRole('link', {name: 'Ampliar cámara Cámara de prueba'})).toBeTruthy();
    const statusButton = screen.getByRole('button', {
      name: 'Pos. antigua. Posiblemente desactualizada. Consultar detalles.',
    });
    fireEvent.click(statusButton);

    expect(screen.getByText('31/12/2020 16:40:00 (OCR)')).toBeTruthy();
    expect(screen.getByText('Antigüedad no verificada')).toBeTruthy();
    expect(screen.queryByText(/cámara no disponible/)).toBeNull();
  });

  it('shows the original camera card for a download failure without its reason', () => {
    render(
      <UnavailableResourcesProvider>
        <UnavailableItems/>
        <WebcamCard webcam={webcam} href="/carousel?index=0"/>
      </UnavailableResourcesProvider>,
    );

    fireEvent.click(screen.getByText('Falló la descarga'));

    expect(screen.getByText('1 cámara no disponible')).toBeTruthy();
    fireEvent.click(screen.getByText('1 cámara no disponible'));
    expect(screen.getByRole('link', {name: 'Ampliar cámara Cámara de prueba'})).toBeTruthy();
    expect(screen.getByRole('button', {name: /No disponible/}).className).toContain('bg-rose-700');
    expect(screen.queryByText(/Motivo:/)).toBeNull();
  });

  it('does not classify a timestamp verification failure as an unavailable camera', () => {
    render(
      <UnavailableResourcesProvider>
        <UnavailableItems/>
        <WebcamCard webcam={webcam} href="/carousel?index=0"/>
      </UnavailableResourcesProvider>,
    );

    fireEvent.click(screen.getByText('Fallo de captura'));

    expect(screen.queryByText(/cámara no disponible/)).toBeNull();
  });
});