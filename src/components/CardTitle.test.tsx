import {render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import CardTitle from './CardTitle';

describe('CardTitle', () => {
  it.each([
    ['incident', '⚠️'],
    ['pmv', '📟'],
    ['camera', '📹'],
    ['ski', '⛷️'],
    ['social', '💬'],
    ['weather', '🌦️'],
    ['bus', '🚌'],
    ['train', '🚆'],
  ] as const)('renders the %s icon before its accessible title', (category, icon) => {
    render(<CardTitle category={category}>Card name</CardTitle>);

    const heading = screen.getByRole('heading', {name: 'Card name', level: 2});
    const iconElement = heading.firstElementChild;

    expect(iconElement?.getAttribute('aria-hidden')).toBe('true');
    expect(iconElement?.textContent).toBe(icon);
  });
});
