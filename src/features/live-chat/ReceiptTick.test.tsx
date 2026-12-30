import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RECEIPT_LABEL, ReceiptTick } from './ReceiptTick.tsx';

const svg = (container: HTMLElement) => container.querySelector('svg')!;

describe('ReceiptTick', () => {
  it('labels the three receipts', () => {
    expect(RECEIPT_LABEL).toEqual({ sent: 'Sent', delivered: 'Delivered', read: 'Read' });
  });

  it('draws one tick for sent', () => {
    const { container } = render(<ReceiptTick receipt="sent" />);
    expect(svg(container)).toHaveClass('lucide-check');
    expect(svg(container)).not.toHaveClass('lucide-check-check');
    expect(svg(container)).toHaveAttribute('aria-hidden', 'true');
  });

  it('draws two faint ticks for delivered, which is also the default', () => {
    for (const { container } of [render(<ReceiptTick receipt="delivered" />), render(<ReceiptTick />)]) {
      expect(svg(container)).toHaveClass('lucide-check-check', 'opacity-70');
      expect(svg(container)).toHaveAttribute('stroke-width', '2');
    }
  });

  it('draws two bold ticks for read', () => {
    const { container } = render(<ReceiptTick receipt="read" />);
    expect(svg(container)).toHaveClass('lucide-check-check');
    expect(svg(container)).not.toHaveClass('opacity-70');
    expect(svg(container)).toHaveAttribute('stroke-width', '3');
  });
});
