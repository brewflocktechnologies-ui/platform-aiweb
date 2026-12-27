// The dashboard's routes, in one place: the sidebar, the breadcrumb and the router read it.
export interface NavEntry {
  path: string;
  label: string;
}

export const navEntries: readonly NavEntry[] = [
  { path: '/tenants', label: 'Tenants' },
  { path: '/channels', label: 'Channels' },
  { path: '/chat', label: 'Chat' },
  { path: '/archived-chat', label: 'Archived chat' },
];

/** Screens that are not in the sidebar: the wizard and the archive. Each has a parent for the breadcrumb and back button. */
export const subScreens: Record<string, { label: string; parent: string }> = {
  '/tenants/new': { label: 'Add Tenant', parent: '/tenants' },
  '/archived': { label: 'Archived Items', parent: '/tenants' },
};
