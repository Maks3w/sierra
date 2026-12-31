import {render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import DgtPmv from './DgtPmv';

vi.mock('next/image', () => ({
  default: ({src, alt, width, height}: {
    src: string;
    alt: string;
    width: number;
    height: number;
  }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} width={width} height={height}/>
  ),
}));

const panelData = {
  idPMV: 1234,
  fechahora: '2026-12-17T09:16:27Z',
  alternancias: [
    {
      alternancia: '1',
      graficos: [
        {pictograma: 'XDGT', subpanel: 1},
        {pictograma: 'XDGT', subpanel: 3},
      ],
      textos: [{texto: 'CAMPAÑA\nESPECIAL', subpanel: 2}],
    },
    {
      alternancia: '2',
      graficos: [{pictograma: '0', subpanel: 1}],
      textos: [{texto: 'CONTROLES DE DROGAS', subpanel: 2}],
    },
  ],
};

describe('DgtPmv', () => {
  it('renders current PMV alternations with etraffic pictograms', () => {
    const {container} = render(
      <DgtPmv
        panel={panelData}
        urlBase="https://etraffic.dgt.es/estaticosEtraffic/Iconografia/pictogramas"
      />,
    );

    expect(screen.getByText(/CAMPAÑA/)).toBeTruthy();
    expect(screen.getByText('CONTROLES DE DROGAS')).toBeTruthy();
    expect(screen.getAllByAltText('Señal izquierda')[0].getAttribute('src')).toBe(
      'https://etraffic.dgt.es/estaticosEtraffic/Iconografia/pictogramas/XDGT.png',
    );
    expect(screen.getAllByAltText('Señal izquierda')).toHaveLength(1);
    expect(container.querySelector('#panel_1234_1')).not.toBeNull();
    expect(container.querySelector('#panel_1234_2')).not.toBeNull();
  });

  it('renders a message when panel data is missing', () => {
    render(<DgtPmv urlBase="https://etraffic.dgt.es/estaticosEtraffic/Iconografia/pictogramas"/>);

    expect(screen.getByText('Este panel no tiene un mensaje activo.')).toBeTruthy();
  });
});
