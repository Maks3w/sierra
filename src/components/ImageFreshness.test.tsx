import {act, fireEvent, render, screen} from '@testing-library/react';
import {useEffect} from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import ImageFreshness from './ImageFreshness';

afterEach(() => {
  vi.useRealTimers();
});

describe('ImageFreshness', () => {
  it('shows the last validation result and next attempt time for a weather image', () => {
    render(
      <ImageFreshness
        ageMinutes={5}
        capturedAt={Date.parse('2026-12-31T16:00:00.000Z')}
        freshUntilMinutes={10}
        hideAfterMinutes={60}
        titleCategory="weather"
        title="Temperatura"
        lastAttemptAt={Date.parse('2026-12-31T16:00:00.000Z')}
        lastAttemptResult="Comprobación completada: captura en plazo"
        nextAttemptAt={Date.parse('2026-12-31T16:05:00.000Z')}
      >
        <div role="img" aria-label="Temperatura"/>
      </ImageFreshness>,
    );

    fireEvent.click(screen.getByRole('button', {name: /En plazo/}));

    expect(screen.getByText('Último intento')).toBeTruthy();
    expect(screen.getByText('Comprobación completada: captura en plazo')).toBeTruthy();
    expect(screen.getByText('Próximo intento')).toBeTruthy();
    expect(screen.getByText('31 dic 2026, 17:05:00')).toBeTruthy();
  });

  it('shows Last-Modified in the same date format as OCR in the details dropdown', () => {
    const lastModified = 'Wed, 31 Dec 2026 15:20:00 GMT';
    render(
      <ImageFreshness
        ageMinutes={5}
        capturedAt={Date.parse(lastModified)}
        captureSource="last-modified"
        lastModified={lastModified}
        freshUntilMinutes={10}
        hideAfterMinutes={60}
        titleCategory="camera"
        title="Cámara de prueba"
      >
        <div role="img" aria-label="Cámara de prueba"/>
      </ImageFreshness>,
    );

    fireEvent.click(screen.getByRole('button', {name: /En plazo/}));

    expect(screen.getByText('Last-Modified')).toBeTruthy();
    expect(screen.getByText('31/12/2026 16:20:00')).toBeTruthy();
  });

  it('keeps an unparseable Last-Modified value visible', () => {
    const lastModified = 'fecha no válida';
    render(
      <ImageFreshness
        ageMinutes={5}
        lastModified={lastModified}
        freshUntilMinutes={10}
        hideAfterMinutes={60}
        titleCategory="camera"
        title="Cámara de prueba"
      >
        <div role="img" aria-label="Cámara de prueba"/>
      </ImageFreshness>,
    );

    fireEvent.click(screen.getByRole('button', {name: /En plazo/}));

    expect(screen.getByText(lastModified)).toBeTruthy();
  });

  it('shows a time-only OCR reading as unverified without inferring a date', () => {
    render(
      <ImageFreshness
        ageMinutes={null}
        capturedAt={null}
        captureSource="ocr-time-only"
        classification="uncertain"
        uncertaintyReason="time-only"
        ocrReading="14:40:04"
        ocrTime="14:40:04"
        freshUntilMinutes={10}
        hideAfterMinutes={60}
        titleCategory="camera"
        title="Cámara de prueba"
        refreshInterval={5}
        delayTime={5}
      >
        <div role="img" aria-label="Cámara de prueba"/>
      </ImageFreshness>,
    );

    expect(screen.getByRole('img')).toBeTruthy();

    const detailsButton = screen.getByRole('button', {name: /Sin verificar/});
    expect(detailsButton.getAttribute('aria-expanded')).toBe('false');
    expect(detailsButton.textContent).toContain('↓');
    const details = document.getElementById(detailsButton.getAttribute('aria-controls')!);
    expect(details?.hidden).toBe(true);
    fireEvent.click(detailsButton);
    expect(detailsButton.getAttribute('aria-expanded')).toBe('true');
    expect(detailsButton.textContent).toContain('↑');
    expect(details?.hidden).toBe(false);
    expect(screen.getByText('Cada 5 min')).toBeTruthy();
    expect(screen.getByText('14:40:04 (OCR)')).toBeTruthy();
    expect(screen.queryByText('Posiblemente desactualizada')).toBeNull();
    expect(screen.getByText('Antigüedad no verificada')).toBeTruthy();
    expect(screen.queryByText(/fecha local inferida/)).toBeNull();
    fireEvent.click(detailsButton);
    expect(detailsButton.textContent).toContain('↓');
  });

  it('shows suspicious full-date OCR without exposing an age or hiding the image', () => {
    render(
      <ImageFreshness
        ageMinutes={59}
        capturedAt={Date.parse('2020-12-31T15:20:00.000Z')}
        captureSource="ocr"
        classification="uncertain"
        uncertaintyReason="single-component"
        ocrReading="31/12/2020 16:20:00"
        freshUntilMinutes={10}
        hideAfterMinutes={60}
        titleCategory="camera"
        title="Cámara de prueba"
      >
        <div role="img" aria-label="Cámara de prueba"/>
      </ImageFreshness>,
    );

    const statusButton = screen.getByRole('button', {
      name: 'Pos. antigua. Posiblemente desactualizada. Consultar detalles.',
    });
    expect(screen.getByRole('img')).toBeTruthy();
    expect(statusButton.className).toContain('bg-amber-700');
    expect(statusButton.getAttribute('aria-expanded')).toBe('false');
    expect(statusButton.textContent).toContain('Pos. antigua');
    expect(statusButton.getAttribute('aria-controls')).toBeTruthy();
    statusButton.focus();
    expect(document.activeElement).toBe(statusButton);
    fireEvent.click(statusButton);

    expect(screen.getByText('Posiblemente desactualizada')).toBeTruthy();
    expect(screen.getByText('31/12/2020 16:20:00 (OCR)')).toBeTruthy();
    expect(screen.getByText('Antigüedad no verificada')).toBeTruthy();
    expect(screen.queryByText('Hace 59 min')).toBeNull();
  });

  it('distinguishes conflicting OCR readings from possibly outdated images', () => {
    render(
      <ImageFreshness
        ageMinutes={null}
        capturedAt={Date.parse('2026-12-31T21:03:58.000Z')}
        captureSource="ocr"
        classification="uncertain"
        uncertaintyReason="conflicting-readings"
        ocrReading="31-12-2026 22:03:58"
        freshUntilMinutes={15}
        hideAfterMinutes={60}
        titleCategory="camera"
        title="CL-601 PK 24"
      >
        <div role="img" aria-label="CL-601 PK 24"/>
      </ImageFreshness>,
    );

    const statusButton = screen.getByRole('button', {
      name: 'Dudosa. Lecturas OCR en conflicto. Consultar detalles.',
    });
    expect(statusButton.textContent).toContain('Dudosa');
    fireEvent.click(statusButton);

    expect(screen.getByText('Lecturas OCR en conflicto')).toBeTruthy();
    expect(screen.queryByText('Posiblemente desactualizada')).toBeNull();
    expect(screen.getByText('31-12-2026 22:03:58 (OCR)')).toBeTruthy();
  });

  it('keeps an image visible and marks it stale after the maximum useful age', () => {
    vi.useFakeTimers();
    render(
      <ImageFreshness
        ageMinutes={59}
        capturedAt={Date.parse('2026-12-31T12:00:00.000Z')}
        freshUntilMinutes={10}
        hideAfterMinutes={60}
        titleCategory="camera"
        title="Cámara de prueba"
      >
        <div role="img" aria-label="Cámara de prueba"/>
      </ImageFreshness>,
    );

    expect(screen.getByRole('img')).toBeTruthy();
    act(() => vi.advanceTimersByTime(60_000));

    expect(screen.getByRole('img')).toBeTruthy();
    expect(screen.getByRole('button', {name: /Antigua/}).className).toContain('bg-amber-700');
  });

  it('keeps an image with unknown age marked as unverified', () => {
    render(
      <ImageFreshness
        ageMinutes={null}
        freshUntilMinutes={10}
        hideAfterMinutes={60}
        titleCategory="camera"
        title="Cámara de prueba"
      >
        <div role="img" aria-label="Cámara de prueba"/>
      </ImageFreshness>,
    );

    expect(screen.getByRole('img')).toBeTruthy();
    expect(screen.getByText('Sin verificar')).toBeTruthy();
    const detailsButton = screen.getByRole('button', {name: /Sin verificar/});
    expect(detailsButton.className).toContain('bg-gray-600');
    expect(detailsButton).toBeTruthy();
    fireEvent.click(detailsButton);
    expect(screen.getAllByText('No disponible')).toHaveLength(2);
  });

  it('shows when the last refresh attempt ran and how it finished', () => {
    render(
      <ImageFreshness
        ageMinutes={5}
        capturedAt={Date.parse('2026-12-31T16:00:00.000Z')}
        freshUntilMinutes={15}
        hideAfterMinutes={60}
        titleCategory="camera"
        title="Cámara de prueba"
        refreshInterval={5}
        delayTime={5}
        refreshGraceMinutes={5}
        refreshAttempt={{
          scheduledAt: Date.parse('2026-12-31T16:10:00.000Z'),
          startedAt: Date.parse('2026-12-31T16:12:00.000Z'),
          completedAt: Date.parse('2026-12-31T16:13:00.000Z'),
          result: 'unchanged',
        }}
      >
        <div role="img" aria-label="Cámara de prueba"/>
      </ImageFreshness>,
    );

    expect(screen.getByRole('button', {name: /En plazo/})).toBeTruthy();
    fireEvent.click(screen.getByRole('button', {name: /En plazo/}));

    expect(screen.getByText('Gracia del proveedor')).toBeTruthy();
    expect(screen.getByText('Último intento')).toBeTruthy();
    expect(screen.getByText('31 dic 2026, 17:12:00')).toBeTruthy();
    expect(screen.getByText('La captura no ha cambiado')).toBeTruthy();
    expect(screen.getByText(/2 min tarde/)).toBeTruthy();
  });

  it('marks a recognized unavailable image with a red label while keeping it visible', () => {
    render(
      <ImageFreshness
        ageMinutes={null}
        freshUntilMinutes={10}
        hideAfterMinutes={60}
        titleCategory="camera"
        title="Cámara de prueba"
        outOfService
      >
        <div role="img" aria-label="Cámara de prueba"/>
      </ImageFreshness>,
    );

    expect(screen.getByRole('img')).toBeTruthy();
    const unavailableButton = screen.getByRole('button', {name: /No disponible/});
    expect(unavailableButton.className).toContain('bg-rose-700');
  });

  it('updates capture details without remounting its image or retaining the old age counter', () => {
    vi.useFakeTimers();
    const mounted = vi.fn();
    const unmounted = vi.fn();
    function TrackedImage() {
      useEffect(() => {
        mounted();
        return unmounted;
      }, []);
      return <div role="img" aria-label="Cámara de prueba"/>;
    }
    const capturedAt = Date.parse('2026-12-31T13:40:04.000Z');
    const {rerender} = render(
      <ImageFreshness
        ageMinutes={5}
        capturedAt={capturedAt}
        freshUntilMinutes={10}
        hideAfterMinutes={60}
        titleCategory="camera"
        title="Cámara de prueba"
      >
        <TrackedImage/>
      </ImageFreshness>,
    );
    const image = screen.getByRole('img');

    act(() => vi.advanceTimersByTime(60_000));
    expect(mounted).toHaveBeenCalledTimes(1);

    rerender(
      <ImageFreshness
        ageMinutes={0}
        capturedAt={capturedAt + 60_000}
        freshUntilMinutes={10}
        hideAfterMinutes={60}
        titleCategory="camera"
        title="Cámara de prueba"
      >
        <TrackedImage/>
      </ImageFreshness>,
    );

    expect(screen.getByRole('img')).toBe(image);
    expect(mounted).toHaveBeenCalledTimes(1);
    expect(unmounted).not.toHaveBeenCalled();
    const validButton = screen.getByRole('button', {name: /En plazo/});
    expect(validButton.className).toContain('bg-emerald-700');
    fireEvent.click(validButton);
    expect(screen.getByText('Hace menos de 1 min')).toBeTruthy();
  });

  it('hides the previous capture date while a camera image is being verified', () => {
    render(
      <ImageFreshness
        ageMinutes={3}
        capturedAt={Date.parse('2026-12-31T13:40:04.000Z')}
        captureSource="ocr"
        freshUntilMinutes={10}
        hideAfterMinutes={60}
        titleCategory="camera"
        title="Cámara de prueba"
        verificationStatus="verifying"
      >
        <div role="img" aria-label="Cámara de prueba"/>
      </ImageFreshness>,
    );

    expect(screen.getByText('Verificando…')).toBeTruthy();
    expect(screen.getByRole('button', {name: /Verificando/}).className).toContain('bg-gray-600');
    expect(screen.getByText('Fecha de captura').parentElement?.textContent)
      .toContain('Fecha de capturaNo disponible');
    expect(screen.queryByText('31 dic 2026, 14:40:04')).toBeNull();
  });

  it('keeps a configured out-of-service camera hidden with its specific reason', () => {
    render(
      <ImageFreshness
        ageMinutes={null}
        freshUntilMinutes={10}
        hideAfterMinutes={60}
        titleCategory="camera"
        title="Estadio"
        forceUnavailable
        hiddenReason="La cámara está fuera de servicio."
      >
        <div role="img" aria-label="Cámara de prueba"/>
      </ImageFreshness>,
    );

    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByRole('button', {name: /Sin servicio/}).className).toContain('bg-rose-700');
    expect(screen.getByRole('status').textContent)
      .toContain('Motivo: La cámara está fuera de servicio.');
  });
});
