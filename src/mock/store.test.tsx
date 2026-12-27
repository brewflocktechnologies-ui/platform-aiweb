import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { getState, log, resetStore, selectedTenant, uid, update, useStore } from './store.ts';

describe('mock store', () => {
  beforeEach(() => resetStore());

  it('starts with the template data and selects the first tenant', () => {
    expect(getState().tenants.map((t) => t.name)).toEqual(['Tesla', 'SpaceX', 'Nova Health']);
    expect(selectedTenant(getState())?.id).toBe('t_tesla');
  });

  it('returns undefined when the selected tenant does not exist', () => {
    update((d) => {
      d.selectedTenantId = 'nope';
    });
    expect(selectedTenant(getState())).toBeUndefined();
  });

  it('update replaces the state and log prepends an audit line', () => {
    const before = getState();
    update((d) => log(d, 'Did', 'thing'));
    expect(getState()).not.toBe(before);
    expect(getState().activity[0]).toMatchObject({ actor: 'Alex Morgan', action: 'Did', target: 'thing' });
    update((d) => log(d, 'Other', 'x', 'Someone'));
    expect(getState().activity[0]?.actor).toBe('Someone');
  });

  it('uid is unique and prefixed', () => {
    const a = uid('x_');
    const b = uid('x_');
    expect(a.startsWith('x_')).toBe(true);
    expect(a).not.toBe(b);
  });

  it('useStore re-renders on update and on reset', () => {
    function Count() {
      const n = useStore((s) => s.tenants.length);
      return <output>{n}</output>;
    }
    const { unmount } = render(<Count />);
    expect(screen.getByRole('status')).toHaveTextContent('3');
    act(() => update((d) => (d.tenants = d.tenants.slice(1))));
    expect(screen.getByRole('status')).toHaveTextContent('2');
    act(() => resetStore());
    expect(screen.getByRole('status')).toHaveTextContent('3');
    unmount();
    // After unmount the listener is removed; updating must not throw.
    act(() => update((d) => (d.tenants = [])));
  });
});
