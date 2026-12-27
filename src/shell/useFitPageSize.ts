import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

interface FitOptions {
  /** The size to use until a measurement is possible (and where there is no layout, as in a test DOM). */
  fallback: number;
  /** Never fewer rows than this, however small the window is. */
  min: number;
  /** Never more rows than this. */
  max: number;
}

/**
 * How many rows of the table inside `ref` fit between its top and the bottom of the window, so the page does not scroll.
 * Row height and the table's own chrome (header, pagination bar) are measured, not assumed, so it follows any theme,
 * font size or wrapped filter bar. It measures again when the window is resized and after each render.
 */
export function useFitPageSize(
  ref: RefObject<HTMLElement | null>,
  { fallback, min, max }: Readonly<FitOptions>,
) {
  const [size, setSize] = useState(fallback);
  const frame = useRef(0);

  const measure = useCallback(() => {
    const box = ref.current;
    if (!box) return;
    // Rows with several cells only: an empty-state row spans the table and says nothing about a data row's height.
    const rows = [...box.querySelectorAll('tbody tr')].filter((row) => row.querySelectorAll('td').length > 1);
    if (rows.length === 0) return;
    const rowsHeight = rows.reduce((sum, row) => sum + row.getBoundingClientRect().height, 0);
    const rowHeight = rowsHeight / rows.length;
    if (!rowHeight) return;
    const rect = box.getBoundingClientRect();
    const chrome = rect.height - rowsHeight;
    const top = rect.top + window.scrollY;
    const bottomGap =
      Number.parseFloat(getComputedStyle(box.closest('main') ?? document.body).paddingBottom) || 0;
    const fit = Math.floor((window.innerHeight - top - bottomGap - chrome) / rowHeight);
    setSize(Math.min(max, Math.max(min, fit)));
  }, [ref, min, max]);

  // After every render: the rows on the page may have changed. Run in a frame, so it never sets state during the render.
  useEffect(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(measure);
    return () => cancelAnimationFrame(frame.current);
  });

  useEffect(() => {
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure]);

  return size;
}
