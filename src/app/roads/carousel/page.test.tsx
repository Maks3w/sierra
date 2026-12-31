import {render, screen} from '@testing-library/react';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import RoadCarouselPage from './page';

const {getRoadCamerasMock} = vi.hoisted(() => ({
  getRoadCamerasMock: vi.fn(),
}));

vi.mock('@/lib/dgt/roadIncidents', () => ({
  getRoadCameras: getRoadCamerasMock,
}));

vi.mock('@/components/dgt/RoadCarousel', () => ({
  default: ({webcams, initialIndex}: {webcams: {name: string}[]; initialIndex: number}) => (
    <div data-testid="road-carousel" data-initial-index={initialIndex}>
      {webcams[initialIndex]?.name}
    </div>
  ),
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
});

describe('RoadCarouselPage', () => {
  it('opens the selected camera without checking its freshness first', async () => {
    getRoadCamerasMock.mockResolvedValue([
      {...unavailableCamera, camera: {idCamara: 'other-camera'}},
      unavailableCamera,
    ]);

    render(await RoadCarouselPage({
      searchParams: Promise.resolve({camera: 'camera-down'}),
    }));

    expect(screen.getByTestId('road-carousel').textContent).toBe('Test camera');
    expect(screen.getByTestId('road-carousel').getAttribute('data-initial-index')).toBe('1');
    expect(getRoadCamerasMock).toHaveBeenCalledOnce();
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
