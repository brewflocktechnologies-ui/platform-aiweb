import { beforeEach, describe, expect, it } from 'vitest';
import { getState, resetStore } from '../../mock/store.ts';
import { archiveTenant, asStatus, saveTenant, toggleTenantActive } from './tenants.ts';

describe('tenants', () => {
  beforeEach(() => resetStore());

  it('keeps the template statuses as text', () => {
    expect(asStatus('Suspend')).toBe('Suspend');
  });

  it('saves a patch on the one tenant and logs it', () => {
    saveTenant('t_spacex', { name: 'SpaceX 2', region: 'India', plan: 'Starter', status: 'Suspend' });
    const t = getState().tenants.find((x) => x.id === 't_spacex');
    expect(t).toMatchObject({ name: 'SpaceX 2', region: 'India', plan: 'Starter', status: 'Suspend' });
    expect(getState().tenants.find((x) => x.id === 't_tesla')?.name).toBe('Tesla');
    expect(getState().activity[0]).toMatchObject({ action: 'Tenant updated', target: 'SpaceX 2' });
  });

  it('archives a tenant: removes it, archives it, returns its name', () => {
    expect(archiveTenant('t_nova')).toBe('Nova Health');
    expect(getState().tenants.some((t) => t.id === 't_nova')).toBe(false);
    expect(getState().archived[0]).toMatchObject({
      kind: 'tenant',
      label: 'Nova Health',
      detail: 'Platform',
    });
    expect(getState().activity[0]?.action).toBe('Archived tenant');
  });

  it('returns undefined for an unknown tenant', () => {
    expect(archiveTenant('nope')).toBeUndefined();
    expect(toggleTenantActive('nope')).toBeUndefined();
    expect(getState().archived).toHaveLength(0);
  });

  it('toggles Active to Inactive and anything else back to Active', () => {
    expect(toggleTenantActive('t_tesla')).toEqual({ name: 'Tesla', status: 'Inactive' });
    expect(getState().tenants.find((t) => t.id === 't_tesla')?.status).toBe('Inactive');
    expect(getState().tenants.find((t) => t.id === 't_spacex')?.status).toBe('Active');
    expect(toggleTenantActive('t_tesla')).toEqual({ name: 'Tesla', status: 'Active' });
    expect(toggleTenantActive('t_nova')?.status).toBe('Active');
    expect(getState().activity[0]?.target).toBe('Nova Health → Active');
  });
});
