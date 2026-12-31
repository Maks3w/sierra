import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import {act, fireEvent, render, screen} from '@testing-library/react';
import {renderToString} from 'react-dom/server';
import WebcamImage from './WebcamImage';
import { Webcam } from '@/types/Places';

const mockWebcam: Webcam = {
  name: 'Test Webcam',
  url: 'https://example.com/webcam.jpg',
  refreshInterval: 1,
  providerName: 'Test Provider',
  providerImage: 'My image',
  delayTime: 0,
};

const mockWebcamWithProxy: Webcam = {
  name: 'Test Webcam with Proxy',
  url: 'https://example.com/webcam-proxy.jpg',
  refreshInterval: 1,
  providerName: 'Test Provider',
  providerImage: 'My image with proxy',
  delayTime: 0,
  needsProxy: true,
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2023-01-01T00:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

const renderWithInitialRefresh = (webcam: Webcam) => {
  const result = render(<WebcamImage webcam={webcam} />);
  act(() => vi.advanceTimersByTime(0));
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
    renderWithInitialRefresh(mockWebcam);
    const component = screen.getByTestId("webcam-image");
    expect(component).toMatchSnapshot();
  });

  it('handles image error', async () => {
    renderWithInitialRefresh(mockWebcam);
    const image = screen.getByAltText(`${mockWebcam.providerName} - ${mockWebcam.providerImage}`);

    fireEvent.error(image)
    const component = screen.getByTestId("webcam-image");
    expect(screen.getByRole('alert').textContent).toBe('No se pudo cargar la imagen de esta cámara.');
    expect(component).toMatchSnapshot();
  });

  it('does not reload the image when a refresh passes an equal webcam', () => {
    const {rerender} = renderWithInitialRefresh(mockWebcam);
    const image = screen.getByRole('img') as HTMLImageElement;
    const initialSrc = image.src;

    act(() => vi.advanceTimersByTime(30_000));
    rerender(<WebcamImage webcam={{...mockWebcam}} />);
    act(() => vi.advanceTimersByTime(1000));
    expect(image.src).toBe(initialSrc);

    act(() => vi.advanceTimersByTime(30_000));
    expect(image.src).not.toBe(initialSrc);
  });

  it('generates direct URL when needsProxy is false', () => {
    renderWithInitialRefresh(mockWebcam);
    const image = screen.getByAltText(`${mockWebcam.providerName} - ${mockWebcam.providerImage}`) as HTMLImageElement;
    expect(image.src).toBe('https://example.com/webcam.jpg?1672531200000');
  });

  it('generates proxy URL when needsProxy is true', () => {
    renderWithInitialRefresh(mockWebcamWithProxy);
    const image = screen.getByAltText(`${mockWebcamWithProxy.providerName} - ${mockWebcamWithProxy.providerImage}`) as HTMLImageElement;
    expect(image.src).toContain('/imageProxy?url=');
    expect(image.src).toContain(encodeURIComponent('https://example.com/webcam-proxy.jpg'));
  });
})
