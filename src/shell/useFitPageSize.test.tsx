import { act, render, waitFor } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useFitPageSize } from './useFitPageSize.ts';

const OPTIONS = { fallback: 8, min: 3, max: 20 };

function Table({ rowCells = 2, rows = 4 }: Readonly<{ rowCells?: number; rows?: number }>) {
  const ref = useRef<HTMLDivElement>(null);
  const size = useFitPageSize(ref, OPTIONS);
  return (
    <div ref={ref} data-testid="box">
      <output data-testid="size">{size}</output>
      <table>
        <tbody>
          {Array.from({ length: rows }, (_, i) => (
            <tr key={i}>
              {Array.from({ length: rowCells }, (_, c) => (
                <td key={c}>cell</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** jsdom has no layout: give the box a top and a height, every row a height, and the window a height. */
function stubLayout({ top = 100, rowHeight = 50, chrome = 60, windowHeight = 700, scroll = 0 } = {}) {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const rows = this.closest('[data-testid=box]')?.querySelectorAll('tbody tr').length ?? 0;
    if (this.tagName === 'TR') return { height: rowHeight, top: 0 } as DOMRect;
    if (this.getAttribute('data-testid') === 'box')
      return { height: chrome + rows * rowHeight, top } as DOMRect;
    return { height: 0, top: 0 } as DOMRect;
  });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: windowHeight });
  Object.defineProperty(window, 'scrollY', { configurable: true, value: scroll });
}

const size = (container: HTMLElement) => container.querySelector('[data-testid=size]')!.textContent;

describe('useFitPageSize', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
  });
  afterEach(() => vi.restoreAllMocks());

  it('uses the fallback until it can measure, and where there is no layout', async () => {
    const { container } = render(<Table />);
    await act(() => new Promise((resolve) => requestAnimationFrame(() => resolve(null))));
    expect(size(container)).toBe('8');
  });

  it('fits the rows between the top of the table and the bottom of the window', async () => {
    stubLayout(); // (700 - 100 - 60) / 50 = 10.8
    const { container } = render(<Table />);
    await waitFor(() => expect(size(container)).toBe('10'));
  });

  it('counts the page scroll in the top of the table', async () => {
    stubLayout({ scroll: 100 }); // table starts at 200 on the page: (700 - 200 - 60) / 50 = 8.8
    const { container } = render(<Table />);
    await waitFor(() => expect(size(container)).toBe('8'));
  });

  it('never goes below the minimum or above the maximum', async () => {
    stubLayout({ windowHeight: 200 });
    const small = render(<Table />);
    await waitFor(() => expect(size(small.container)).toBe('3'));
    small.unmount();
    stubLayout({ windowHeight: 5000 });
    const large = render(<Table />);
    await waitFor(() => expect(size(large.container)).toBe('20'));
  });

  it('measures again when the window is resized', async () => {
    stubLayout();
    const { container } = render(<Table />);
    await waitFor(() => expect(size(container)).toBe('10'));
    stubLayout({ windowHeight: 400 }); // (400 - 100 - 60) / 50 = 4.8
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    await waitFor(() => expect(size(container)).toBe('4'));
  });

  it('ignores a row that spans the table (the empty state) and a table with no rows', async () => {
    stubLayout();
    const spanning = render(<Table rowCells={1} />);
    await act(() => new Promise((resolve) => requestAnimationFrame(() => resolve(null))));
    expect(size(spanning.container)).toBe('8');
    spanning.unmount();
    const empty = render(<Table rows={0} />);
    await act(() => new Promise((resolve) => requestAnimationFrame(() => resolve(null))));
    expect(size(empty.container)).toBe('8');
  });
});
