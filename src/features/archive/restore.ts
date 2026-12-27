import {
  getState,
  log,
  update,
  uid,
  type AiAgent,
  type Archived,
  type Channel,
  type Org,
  type State,
  type Tenant,
  type User,
  type Workspace,
} from '../../mock/store.ts';

export type ArchivedKind = Archived['kind'];

/** Archive an item: call inside `update`. The caller removes the item from its own array. */
export function archiveItem(
  draft: State,
  kind: ArchivedKind,
  item: Archived['item'],
  label: string,
  detail: string,
): void {
  draft.archived = [{ id: uid('arc'), kind, label, detail, archivedAt: 'just now', item }, ...draft.archived];
}

/** Put an archived item back into the array of its kind and drop it from the archive. */
export function restoreArchived(id: string): void {
  const entry = getState().archived.find((a) => a.id === id);
  if (!entry) return;
  update((draft) => {
    const { item } = entry;
    switch (entry.kind) {
      case 'tenant':
        draft.tenants = [...draft.tenants, item as Tenant];
        break;
      case 'org':
        draft.orgs = [...draft.orgs, item as Org];
        break;
      case 'workspace':
        draft.workspaces = [...draft.workspaces, item as Workspace];
        break;
      case 'channel':
        draft.channels = [...draft.channels, item as Channel];
        break;
      case 'user':
        draft.users = [...draft.users, item as User];
        break;
      case 'agent':
        draft.agents = [...draft.agents, item as AiAgent];
        break;
    }
    draft.archived = draft.archived.filter((a) => a.id !== id);
    log(draft, 'Restored', entry.label);
  });
}

/** Delete an archived item for good. */
export function deleteArchived(id: string): void {
  const entry = getState().archived.find((a) => a.id === id);
  if (!entry) return;
  update((draft) => {
    draft.archived = draft.archived.filter((a) => a.id !== id);
    log(draft, 'Permanently deleted', entry.label);
  });
}
