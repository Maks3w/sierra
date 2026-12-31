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

    const heading = screen.getByRole('heading', {name: 'Card name', level: 3});
    const iconElement = heading.firstElementChild;

    expect(iconElement?.getAttribute('aria-hidden')).toBe('true');
    expect(iconElement?.textContent).toBe(icon);
  });

  it.each([
    'Cámara - CL-601 PK 10.8',
    'Cámara - CL-601 PK 10.8 con un nombre de título largo que debe poder envolver',
  ])('keeps the title %s and trailing status in a compact wrapping header', (title) => {
    render(
      <CardTitle category="camera" trailing={<span role="status">Verificando…</span>}>
        {title}
      </CardTitle>,
    );

    const heading = screen.getByRole('heading', {name: title, level: 3});
    const header = heading.parentElement;
    const titleText = heading.lastElementChild;

    expect(header?.classList.contains('px-4')).toBe(true);
    expect(header?.classList.contains('py-2')).toBe(true);
    expect(header?.classList.contains('p-4')).toBe(false);
    expect(titleText?.classList.contains('break-words')).toBe(true);
    expect(screen.getByRole('status').textContent).toBe('Verificando…');
  });
});
