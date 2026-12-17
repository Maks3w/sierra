import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DgtPmv from './DgtPmv';

const { getDetallesMock } = vi.hoisted(() => ({
  getDetallesMock: vi.fn(),
}));

vi.mock('@/lib/dgt/infocarApi', () => ({
  getDetalles: getDetallesMock,
}));

vi.mock('next/image', () => ({
  default: ({ src, alt, width, height }: {
    src: string;
    alt: string;
    width: number;
    height: number;
  }) => <img src={src} alt={alt} width={width} height={height} />,
}));

const singlePanelResponse = {
  NumAlternancias: '1',
  drawIz1: 'left.gif',
  drawDer1: 'right.gif',
  mensaje1: '<strong>Panel one</strong>',
  drawIz2: '',
  drawDer2: '',
  mensaje2: '',
};

describe('DgtPmv', () => {
  beforeEach(() => {
    getDetallesMock.mockReset();
  });

  it('gets the panel details and renders the first panel', async () => {
    getDetallesMock.mockResolvedValue(singlePanelResponse);

    const element = await DgtPmv({ panelId: '1234' });
    render(element);

    expect(getDetallesMock).toHaveBeenCalledWith('1234', 'Panel_CMS');
    expect(document.querySelector('#panel_1')).not.toBeNull();
    expect(screen.getByText('Panel one').tagName).toBe('STRONG');
    expect(screen.getByAltText('señal izquierda').getAttribute('src')).toBe(
      'https://infocar.dgt.es/etraffic/img/ICONOenPANELES/left.gif',
    );
    expect(screen.getByAltText('señal derecha').getAttribute('src')).toBe(
      'https://infocar.dgt.es/etraffic/img/ICONOenPANELES/right.gif',
    );
  });

  it('uses apagado.gif when one side of a panel has no image', async () => {
    getDetallesMock.mockResolvedValue({
      ...singlePanelResponse,
      drawIz1: '',
    });

    const element = await DgtPmv({ panelId: 'fallback' });
    render(element);

    expect(screen.getByAltText('señal izquierda').getAttribute('src')).toBe(
      'https://infocar.dgt.es/etraffic/img/ICONOenPANELES/apagado.gif',
    );
  });

  it('renders a second panel only when there are two alternations', async () => {
    getDetallesMock.mockResolvedValue({
      ...singlePanelResponse,
      NumAlternancias: '2',
      drawIz2: 'left-2.gif',
      drawDer2: 'right-2.gif',
      mensaje2: '<span>Panel two</span>',
    });

    const element = await DgtPmv({ panelId: 'alternating' });
    render(element);

    expect(document.querySelector('#panel_1')).not.toBeNull();
    expect(document.querySelector('#panel_2')).not.toBeNull();
    expect(screen.getByText('Panel two').tagName).toBe('SPAN');
  });

  it('does not render a second panel for one alternation', async () => {
    getDetallesMock.mockResolvedValue(singlePanelResponse);

    const element = await DgtPmv({ panelId: 'single' });
    render(element);

    expect(document.querySelector('#panel_2')).toBeNull();
  });
});
