import {render, screen} from '@testing-library/react';
import {expect, it, vi} from 'vitest';
import PlaceSelector from './PlaceSelector';

vi.mock('next/navigation', () => ({usePathname: () => '/Valdesqu%C3%AD'}));

it('marks only the current page, also when its name is encoded', () => {
  render(<PlaceSelector/>);

  const current = screen.getAllByRole('link').filter((link) => link.hasAttribute('aria-current'));
  expect(current.map(({textContent}) => textContent)).toEqual(['Valdesquí']);
});
