import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyMode, currentMode, setMode, useMode } from './theme.ts';

const mockMatchMedia = (dark: boolean) =>
  vi
    .spyOn(window, 'matchMedia')
    .mockImplementation(((query: string) => ({ matches: dark, media: query })) as never);

describe('theme', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('uses a saved mode first', () => {
    mockMatchMedia(true);
    localStorage.setItem('aiweb.mode', 'light');
    expect(currentMode()).toBe('light');
    localStorage.setItem('aiweb.mode', 'dark');
    expect(currentMode()).toBe('dark');
  });

  it('falls back to the system mode when nothing valid is saved', () => {
    mockMatchMedia(true);
    expect(currentMode()).toBe('dark');
    localStorage.setItem('aiweb.mode', 'sepia');
    expect(currentMode()).toBe('dark');
    mockMatchMedia(false);
    expect(currentMode()).toBe('light');
  });

  it('falls back to light when matchMedia is missing', () => {
    const original = window.matchMedia;
    // Simulate an environment without matchMedia.
    Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: undefined });
    try {
      expect(currentMode()).toBe('light');
    } finally {
      Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: original });
    }
  });

  it('applyMode sets the attributes on <html>, with a default or given system', () => {
    applyMode('dark');
    expect(document.documentElement.dataset.dsMode).toBe('dark');
    expect(document.documentElement.dataset.dsSystem).toBe('default');
    applyMode('light', 'other');
    expect(document.documentElement.dataset.dsSystem).toBe('other');
  });

  it('setMode saves, applies and notifies subscribers of useMode', () => {
    mockMatchMedia(false);
    function Probe() {
      return <output>{useMode()}</output>;
    }
    const { unmount } = render(<Probe />);
    expect(screen.getByRole('status')).toHaveTextContent('light');
    act(() => setMode('dark'));
    expect(screen.getByRole('status')).toHaveTextContent('dark');
    expect(localStorage.getItem('aiweb.mode')).toBe('dark');
    expect(document.documentElement.dataset.dsMode).toBe('dark');
    unmount();
    act(() => setMode('light'));
    expect(localStorage.getItem('aiweb.mode')).toBe('light');
  });
});
