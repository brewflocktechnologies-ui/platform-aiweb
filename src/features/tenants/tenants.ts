import { getState, log, update, type Tenant } from '../../mock/store.ts';
import { archiveItem } from '../archive/restore.ts';

export const statusFilters = ['All', 'Active', 'Inactive', 'Trial', 'Suspend'] as const;
export const statusOptions = ['Active', 'Inactive', 'Trial', 'Suspend'] as const;

/** The template has statuses the store's type does not list (Inactive, Suspend): they are kept as text. */
export const asStatus = (value: string) => value as Tenant['status'];

export function saveTenant(id: string, patch: Pick<Tenant, 'name' | 'region' | 'plan' | 'status'>): void {
  update((draft) => {
    draft.tenants = draft.tenants.map((t) => (t.id === id ? { ...t, ...patch } : t));
    log(draft, 'Tenant updated', patch.name);
  });
}

export function archiveTenant(id: string): string | undefined {
  const tenant = getState().tenants.find((t) => t.id === id);
  if (!tenant) return undefined;
  update((draft) => {
    draft.tenants = draft.tenants.filter((t) => t.id !== id);
    archiveItem(draft, 'tenant', tenant, tenant.name, 'Platform');
    log(draft, 'Archived tenant', tenant.name);
  });
  return tenant.name;
}

export function toggleTenantActive(id: string): { name: string; status: string } | undefined {
  const tenant = getState().tenants.find((t) => t.id === id);
  if (!tenant) return undefined;
  const status = tenant.status === 'Active' ? 'Inactive' : 'Active';
  update((draft) => {
    draft.tenants = draft.tenants.map((t) => (t.id === id ? { ...t, status: asStatus(status) } : t));
    log(draft, 'Tenant status updated', `${tenant.name} → ${status}`);
  });
  return { name: tenant.name, status };
}
