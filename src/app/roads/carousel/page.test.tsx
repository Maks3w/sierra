import {render, screen} from '@testing-library/react';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import RoadCarouselPage from './page';

const {getRoadCamerasMock, splitByAvailabilityMock} = vi.hoisted(() => ({
  getRoadCamerasMock: vi.fn(),
  splitByAvailabilityMock: vi.fn(),
}));

vi.mock('@/lib/dgt/roadIncidents', () => ({
  getRoadCameras: getRoadCamerasMock,
}));

vi.mock('@/lib/webcams/availability', () => ({
  splitByAvailability: splitByAvailabilityMock,
}));

vi.mock('@/components/dgt/RoadCarousel', () => ({
  default: () => null,
}));

const unavailableCamera = {
  camera: {idCamara: 'camera-down'},
  webcam: {
    name: 'Test camera',
    providerName: 'DGT',
    providerImage: 'M-601 PK 1',
    refreshInterval: 5,
    delayTime: 10,
    url: 'https://example.test/camera.jpg',
  },
};

beforeEach(() => {
  getRoadCamerasMock.mockReset().mockResolvedValue([]);
  splitByAvailabilityMock.mockReset().mockResolvedValue({available: [], unavailable: []});
});

describe('RoadCarouselPage', () => {
  it('distinguishes an unavailable selected camera from a load failure', async () => {
    getRoadCamerasMock.mockResolvedValue([unavailableCamera]);
    splitByAvailabilityMock.mockResolvedValue({
      available: [],
      unavailable: [unavailableCamera],
    });

    render(await RoadCarouselPage({
      searchParams: Promise.resolve({camera: 'camera-down'}),
    }));

    expect(screen.getByRole('status').textContent).toContain(
      'Esta cámara no está disponible en este momento.',
    );
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('announces when no cameras are available', async () => {
    render(await RoadCarouselPage({searchParams: Promise.resolve({})}));

    expect(screen.getByRole('status').textContent).toContain(
      'No hay cámaras disponibles en este momento.',
    );
  });

  it('announces camera data loading failures separately', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    getRoadCamerasMock.mockRejectedValue(new Error('timeout'));

    render(await RoadCarouselPage({searchParams: Promise.resolve({})}));

    expect(screen.getByRole('alert').textContent).toContain('No se pudieron cargar las cámaras.');
    expect(screen.queryByRole('status')).toBeNull();
  });
});
