// The dashboard's routes, in one place: the sidebar, the breadcrumb and the router read it.
export interface NavEntry {
  path: string;
  label: string;
  /** Sidebar section: the platform's own screens, or the selected tenant's. */
  section: 'platform' | 'tenant';
}

export const navEntries: readonly NavEntry[] = [
  { path: '/tenants', label: 'Tenants', section: 'platform' },
  { path: '/channels', label: 'Channels', section: 'platform' },
  { path: '/orgs', label: 'Organizations', section: 'tenant' },
  { path: '/workspaces', label: 'Workspaces', section: 'tenant' },
  { path: '/tenant-channels', label: 'Channels', section: 'tenant' },
  { path: '/users', label: 'Users', section: 'tenant' },
  { path: '/ai-agents', label: 'AI Agents', section: 'tenant' },
  { path: '/audit', label: 'Audit Trail', section: 'tenant' },
];

/** Screens that are not in the sidebar: wizards and the archive. Each has a parent for the breadcrumb and back button. */
export const subScreens: Record<string, { label: string; parent: string }> = {
  '/tenants/new': { label: 'Add Tenant', parent: '/tenants' },
  '/channels/new': { label: 'Connect Channel', parent: '/tenant-channels' },
  '/users/new': { label: 'Add User', parent: '/users' },
  '/ai-agents/new': { label: 'AI Agent Onboarding', parent: '/ai-agents' },
  '/archived': { label: 'Archived Items', parent: '/tenants' },
};
