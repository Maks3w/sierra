import {useEffect} from 'react';
import {fireEvent, render, screen} from '@testing-library/react';
import {expect, it} from 'vitest';
import UnavailableResourcesSummary from './UnavailableResourcesSummary';
import {UnavailableResourcesProvider, useUnavailableResource} from './UnavailableResources';
import UnavailableItems from './UnavailableItems';

function ReportUnavailableResource() {
  const reportUnavailable = useUnavailableResource('camera-1', 'Cámara', 'camera');

  useEffect(() => {
    reportUnavailable('La cámara no está disponible.');
  }, [reportUnavailable]);

  return null;
}

it('links the availability summary to the collapsed unavailable section and opens it', async () => {
  render(
    <UnavailableResourcesProvider>
      <UnavailableItems/>
      <UnavailableResourcesSummary resources={[
        {category: 'pmv', singularLabel: 'PMV activo', pluralLabel: 'PMV activos', total: 8, unavailableCount: 8},
        {category: 'camera', singularLabel: 'cámara activa', pluralLabel: 'cámaras activas', total: 4},
      ]}/>
      <ReportUnavailableResource/>
    </UnavailableResourcesProvider>,
  );

  const link = await screen.findByRole('link', {name: '0 de 8 PMV activos · 3 de 4 cámaras activas'});
  const unavailableGroup = screen.getByText('Recursos no disponibles').closest('details')!;
  expect(unavailableGroup.open).toBe(false);
  expect(link.getAttribute('href')).toBe('#unavailable-resources');

  fireEvent.click(link);

  expect(unavailableGroup.open).toBe(true);
});

it('shows availability without a link when everything is available', () => {
  render(
    <UnavailableResourcesProvider>
      <UnavailableResourcesSummary resources={[
        {category: 'camera', singularLabel: 'cámara activa', pluralLabel: 'cámaras activas', total: 2},
      ]}/>
    </UnavailableResourcesProvider>,
  );

  expect(screen.getByRole('status').textContent).toBe('2 de 2 cámaras activas');
  expect(screen.queryByRole('link')).toBeNull();
});