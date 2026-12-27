import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import * as icons from './icons.tsx';

const all = Object.entries(icons).filter(([name]) => name.startsWith('Icon')) as [
  string,
  (props: icons.IconProps) => React.ReactElement,
][];

describe('icons', () => {
  it('exports icons', () => {
    expect(all.length).toBeGreaterThan(10);
  });

  it.each(all)('%s renders a decorative svg at the default size', (_name, Icon) => {
    const { container } = render(<Icon />);
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('width', svg!.getAttribute('height')!);
  });

  it.each(all)('%s takes a size and passes props through', (_name, Icon) => {
    const { container } = render(<Icon size={40} className="x" data-testid="i" />);
    const svg = container.querySelector('svg')!;
    expect(svg).toHaveAttribute('width', '40');
    expect(svg).toHaveAttribute('height', '40');
    expect(svg).toHaveClass('x');
    expect(svg).toHaveAttribute('data-testid', 'i');
  });
});
