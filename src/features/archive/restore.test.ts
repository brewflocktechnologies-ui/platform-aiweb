import { beforeEach, describe, expect, it } from 'vitest';
import { getState, resetStore, update, type Archived } from '../../mock/store.ts';
import { archiveItem, deleteArchived, restoreArchived } from './restore.ts';

const archive = (kind: Archived['kind'], item: Archived['item'], label = 'L') =>
  update((d) => archiveItem(d, kind, item, label, 'Detail'));

describe('archive restore', () => {
  beforeEach(() => resetStore());

  it('archiveItem puts the newest entry first', () => {
    const tenant = getState().tenants[0]!;
    archive('tenant', tenant, 'One');
    archive('tenant', tenant, 'Two');
    const [first, second] = getState().archived;
    expect(first).toMatchObject({ label: 'Two', kind: 'tenant', detail: 'Detail', archivedAt: 'just now' });
    expect(second?.label).toBe('One');
  });

  it.each([
    ['tenant', (s: ReturnType<typeof getState>) => s.tenants],
    ['org', (s: ReturnType<typeof getState>) => s.orgs],
    ['workspace', (s: ReturnType<typeof getState>) => s.workspaces],
    ['channel', (s: ReturnType<typeof getState>) => s.channels],
    ['user', (s: ReturnType<typeof getState>) => s.users],
    ['agent', (s: ReturnType<typeof getState>) => s.agents],
  ] as const)('restores a %s into its own list', (kind, list) => {
    const s = getState();
    const item = list(s)[0]!;
    update((d) => {
      d.tenants = d.tenants.filter((x) => x !== item);
      d.orgs = d.orgs.filter((x) => x !== item);
      d.workspaces = d.workspaces.filter((x) => x !== item);
      d.channels = d.channels.filter((x) => x !== item);
      d.users = d.users.filter((x) => x !== item);
      d.agents = d.agents.filter((x) => x !== item);
    });
    expect(list(getState())).not.toContain(item);
    archive(kind, item, 'Thing');
    const id = getState().archived[0]!.id;
    restoreArchived(id);
    expect(list(getState())).toContain(item);
    expect(getState().archived).toHaveLength(0);
    expect(getState().activity[0]).toMatchObject({ action: 'Restored', target: 'Thing' });
  });

  it('ignores an unknown id when restoring or deleting', () => {
    const before = getState();
    restoreArchived('missing');
    deleteArchived('missing');
    expect(getState()).toBe(before);
  });

  it('deletes an archived item for good and logs it', () => {
    archive('tenant', getState().tenants[0]!, 'Gone');
    const id = getState().archived[0]!.id;
    const tenants = getState().tenants.length;
    deleteArchived(id);
    expect(getState().archived).toHaveLength(0);
    expect(getState().tenants).toHaveLength(tenants);
    expect(getState().activity[0]).toMatchObject({ action: 'Permanently deleted', target: 'Gone' });
  });
});
