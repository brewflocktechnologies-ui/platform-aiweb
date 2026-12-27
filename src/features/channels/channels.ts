// The channel screens' logic: lookups of where a channel sits and the changes made through the store.
import { archiveItem } from '../archive/restore.ts';
import {
  log,
  uid,
  update,
  type Channel,
  type Org,
  type State,
  type Tenant,
  type Workspace,
} from '../../mock/store.ts';

export const CHANNEL_TYPES = ['WhatsApp', 'Web Chat', 'Email', 'Instagram'] as const;
export const STATUS_CONNECTED = 'Connected ✓';
export const STATUS_PAUSED = 'Paused';
/** Rows per page, as the template's default. */
export const PAGE_SIZE = 6;

export const isConnected = (channel: Channel): boolean => channel.status.includes('Connected');

export interface NewChannel {
  wsId: string;
  type: string;
  name: string;
  endpoint: string;
}

export interface Placement {
  tenant?: Tenant;
  org?: Org;
  workspace?: Workspace;
}

/** Where a workspace sits: its organization and tenant. */
export function placementOf(state: State, wsId: string): Placement {
  const workspace = state.workspaces.find((w) => w.id === wsId);
  const org = state.orgs.find((o) => o.id === workspace?.orgId);
  const tenant = state.tenants.find((t) => t.id === org?.tenantId);
  return { tenant, org, workspace };
}

/** "Tesla › Tesla India › Bangalore", the path the template shows. */
export const pathOf = ({ tenant, org, workspace }: Placement): string =>
  [tenant?.name, org?.name, workspace?.name].filter(Boolean).join(' › ');

/** Add channels (the "Add Channel" dialog) and write one audit line per channel. */
export function addChannels(items: readonly NewChannel[]): void {
  update((draft) => {
    const added: Channel[] = items.map((item) => ({
      id: uid('c_'),
      wsId: item.wsId,
      name: item.name,
      type: item.type,
      endpoint: item.endpoint,
      status: STATUS_CONNECTED,
    }));
    draft.channels = [...draft.channels, ...added];
    added.forEach((channel) =>
      log(draft, 'Channel connected', `${pathOf(placementOf(draft, channel.wsId))} › ${channel.name}`),
    );
  });
}

export function saveChannel(id: string, patch: Partial<Omit<Channel, 'id' | 'wsId'>>): void {
  update((draft) => {
    const current = draft.channels.find((c) => c.id === id);
    if (!current) return;
    const next = { ...current, ...patch };
    draft.channels = draft.channels.map((c) => (c.id === id ? next : c));
    log(draft, 'Channel updated', `${pathOf(placementOf(draft, next.wsId))} › ${next.name}`);
  });
}

/** The template's "delete": the channel moves to the archive and can be restored. */
export function archiveChannel(id: string): void {
  update((draft) => {
    const channel = draft.channels.find((c) => c.id === id);
    if (!channel) return;
    draft.channels = draft.channels.filter((c) => c.id !== id);
    archiveItem(
      draft,
      'channel',
      channel,
      channel.name,
      `${pathOf(placementOf(draft, channel.wsId))} · ${channel.type}`,
    );
    log(draft, 'Archived channel', channel.name);
  });
}

/** The wizard's last step: the channel goes live, and the tenant it belongs to becomes the selected one. */
export function activateChannel(tenantId: string, item: NewChannel): void {
  update((draft) => {
    const channel: Channel = { id: uid('c_'), ...item, status: STATUS_CONNECTED };
    draft.channels = [...draft.channels, channel];
    draft.selectedTenantId = tenantId;
    log(draft, 'Channel connected', `${pathOf(placementOf(draft, item.wsId))} › ${channel.name}`);
  });
}

/** Rows of one page, and the page number kept inside the pages that exist. */
export function pageOf<T>(rows: readonly T[], page: number, size = PAGE_SIZE) {
  const pageCount = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(Math.max(1, page), pageCount);
  return { page: current, pageCount, rows: rows.slice((current - 1) * size, current * size) };
}

export const pagerLabels = { navigation: 'Pagination', previous: '← Prev', next: 'Next →' };
export const formatTotal = ({ total }: { total: number }): string => `Total: ${total} results`;
export const formatPageOf = ({ page, pageCount }: { page: number; pageCount: number }): string =>
  `Page ${page} of ${pageCount}`;
