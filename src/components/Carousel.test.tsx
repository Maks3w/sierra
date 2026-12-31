import {fireEvent, render, screen} from '@testing-library/react';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import Carousel from './Carousel';

const {requestMock, screenfullEnabled} = vi.hoisted(() => ({
  requestMock: vi.fn(),
  screenfullEnabled: {value: true},
}));

vi.mock('screenfull', () => ({
  default: {
    get isEnabled() {
      return screenfullEnabled.value;
    },
    request: requestMock,
  },
}));

vi.mock('react-responsive-carousel', () => ({
  Carousel: ({children}: {children: React.ReactNode}) => <div>{children}</div>,
}));

vi.mock('./WebcamImage', () => ({
  default: () => <div>Camera image</div>,
}));

describe('Carousel', () => {
  beforeEach(() => {
    requestMock.mockReset().mockResolvedValue(undefined);
    screenfullEnabled.value = true;
  });

  it('only requests fullscreen after the user activates the control', async () => {
    render(<Carousel webcams={[]} initialIndex={0} onClose={vi.fn()}/>);

    expect(requestMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', {name: 'Pantalla completa'}));

    expect(requestMock).toHaveBeenCalledWith(document.querySelector('.fixed'));
  });

  it('shows a message instead of throwing when fullscreen permission is denied', async () => {
    requestMock.mockRejectedValue(new TypeError('Permissions check failed'));
    render(<Carousel webcams={[]} initialIndex={0} onClose={vi.fn()}/>);

    fireEvent.click(screen.getByRole('button', {name: 'Pantalla completa'}));

    expect((await screen.findByRole('status')).textContent).toBe(
      'El navegador no ha permitido activar la pantalla completa.',
    );
  });

  it('omits the fullscreen control when the browser does not support it', () => {
    screenfullEnabled.value = false;
    render(<Carousel webcams={[]} initialIndex={0} onClose={vi.fn()}/>);

    expect(screen.queryByRole('button', {name: 'Pantalla completa'})).toBeNull();
  });
});
