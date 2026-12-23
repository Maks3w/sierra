import {render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import DgtIncidentCard from './DgtIncidentCard';
import m601FogIncident from '@/lib/dgt/fixtures/etraffic/m601-fog.2026-12-19.json';
import outsideAreaIncidents from '@/lib/dgt/fixtures/etraffic/incidents-outside-area.2026-12-19.json';
import type {SituationRecord} from '@/lib/dgt/etrafficApi';

vi.mock('next/image', () => ({
  default: ({src, alt}: {src: string; alt: string}) => (
    <span data-testid="dgt-subtype-icon" data-src={src} data-alt={alt}/>
  ),
}));

describe('DgtIncidentCard', () => {
  it.each(outsideAreaIncidents)(
    'renders the out-of-area $causa incident from the DGT feed',
    (incident) => {
      render(<DgtIncidentCard incident={incident}/>);

      expect(screen.getByRole('heading', {
        name: `${incident.causa} - ${incident.carretera} PK ${incident.pkIni}`,
      })).toBeTruthy();
      expect(screen.getByText(incident.subcausa)).toBeTruthy();
      expect(screen.queryByText(incident.fechaInicio)).toBeNull();
      expect(screen.queryByText(incident.provinciaIni)).toBeNull();
      expect(screen.queryByText(incident.municipioIni)).toBeNull();
    },
  );

  it('uses the verified DGT pictogram for a matching road subtype', () => {
    render(<DgtIncidentCard incident={m601FogIncident}/>);

    const icon = screen.getByTestId('dgt-subtype-icon');
    expect(icon.getAttribute('data-src')).toBe(
      'https://etraffic.dgt.es/estaticosEtraffic/Iconografia/iconografiaSubtipoVialidad/visibilidadReducida.png?inline',
    );
    expect(icon.getAttribute('data-alt')).toBe('');
  });

  it('uses the copied DGT icon mapping for subtype labels', () => {
    render(
      <DgtIncidentCard
        incident={{...m601FogIncident, subtipoVialidad: 'Pavimento deslizante'}}
      />,
    );

    expect(screen.getByTestId('dgt-subtype-icon').getAttribute('data-src')).toBe(
      'https://etraffic.dgt.es/estaticosEtraffic/Iconografia/iconografiaSubtipoVialidad/pavimentoDeslizante.png?inline',
    );
  });

  it('uses the DGT warning pictogram for the Advertencia subtype', () => {
    render(
      <DgtIncidentCard
        incident={{...m601FogIncident, subtipoVialidad: 'Advertencia'}}
      />,
    );

    expect(screen.getByTestId('dgt-subtype-icon').getAttribute('data-src')).toBe(
      'https://etraffic.dgt.es/estaticosEtraffic/Iconografia/iconografiaSubtipoVialidad/advertenciaVialidad.png?inline',
    );
  });

  it('shows the payload source in the incident details', () => {
    render(
      <DgtIncidentCard incident={{...m601FogIncident, fuente: 'DGT3.0'}}/>,
    );

    expect(screen.getByText('Fuente: DGT3.0')).toBeTruthy();
  });

  it('links a road and kilometer point to Google Maps', () => {
    render(
      <DgtIncidentCard
        incident={{
          ...m601FogIncident,
          carretera: 'M-601',
          pkIni: 12,
          pkFin: 12,
          geometria: '{"type":"Point","coordinates":[-4.1,40.8]}',
        }}
      />,
    );

    const link = screen.getByRole('link', {name: /M-601 PK 12/});
    expect(link.getAttribute('href')).toBe(
      'https://www.google.com/maps/search/?api=1&query=40.8%2C-4.1',
    );
    expect(link.textContent).toContain(`${m601FogIncident.causa} - M-601 PK 12`);
  });

  it('renders a future cause without assuming optional fields exist', () => {
    const incident: SituationRecord = {
      id: 'future-incident',
      situationId: 'future-situation',
      carretera: 'M-601',
      causa: 'Nueva categoría DGT',
      geometria: '{"type":"Point","coordinates":[-4,40.8]}',
    };

    render(<DgtIncidentCard incident={incident}/>);

    expect(screen.getByRole('heading', {name: 'Nueva categoría DGT - M-601'})).toBeTruthy();
    expect(screen.queryByText(/Sentido:/)).toBeNull();
    expect(screen.queryByText(/PK /)).toBeNull();
    expect(screen.queryByText(/2026/)).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('falls back to the warning icon when no subtype pictogram is mapped', () => {
    const incident = {...outsideAreaIncidents[0], subtipoVialidad: 'Future subtype'};
    render(<DgtIncidentCard incident={incident}/>);

    expect(screen.getByRole('heading', {
      name: `${incident.causa} - ${incident.carretera} PK ${incident.pkIni}`,
    }).firstElementChild?.textContent).toBe('⚠️');
  });
});
