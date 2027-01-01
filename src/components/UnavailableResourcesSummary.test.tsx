import {useEffect} from 'react';
import {render, screen} from '@testing-library/react';
import {expect, it} from 'vitest';
import UnavailableResourcesSummary from './UnavailableResourcesSummary';
import {UnavailableResourcesProvider, useUnavailableResource} from './UnavailableResources';

function ReportUnavailableResource() {
  const reportUnavailable = useUnavailableResource('camera-1', 'Cámara', 'camera');

  useEffect(() => {
    reportUnavailable('La cámara no está disponible.');
  }, [reportUnavailable]);

  return null;
}

it('shows the combined count of static and dynamic unavailable resources', async () => {
  render(
    <UnavailableResourcesProvider>
      <UnavailableResourcesSummary additionalCount={2}/>
      <ReportUnavailableResource/>
    </UnavailableResourcesProvider>,
  );

  expect((await screen.findByRole('status')).textContent).toBe('3 recursos no disponibles');
});

it('does not show a summary when there are no unavailable resources', () => {
  render(
    <UnavailableResourcesProvider>
      <UnavailableResourcesSummary/>
    </UnavailableResourcesProvider>,
  );

  expect(screen.queryByRole('status')).toBeNull();
});