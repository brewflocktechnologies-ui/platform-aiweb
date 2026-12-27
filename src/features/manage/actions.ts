// What the "Manage tenants" lists change in the mock store. Each change adds its audit line.
import { archiveItem } from '../archive/restore.ts';
import { log, uid, update, type Org, type User, type Workspace } from '../../mock/store.ts';

export interface OrgDraft {
  name: string;
  key: string;
  comments: string;
}

export interface WorkspaceDraft {
  orgId: string;
  name: string;
  city: string;
  tz: string;
  hours: string;
}

export const slug = (name: string) => name.trim().toLowerCase().replace(/\s+/g, '-');

export function addOrgs(tenantId: string, region: string, drafts: readonly OrgDraft[]): void {
  update((draft) => {
    const added: Org[] = drafts.map((d) => ({ id: uid('o_'), tenantId, name: d.name, region }));
    draft.orgs = [...draft.orgs, ...added];
    log(draft, 'Organization added', added.map((o) => o.name).join(', '));
  });
}

export function saveOrg(id: string, name: string, region: string): void {
  update((draft) => {
    const org = draft.orgs.find((o) => o.id === id);
    if (!org) return;
    const next = { ...org, name: name.trim() || org.name, region: region.trim() || org.region };
    draft.orgs = draft.orgs.map((o) => (o.id === id ? next : o));
    log(draft, 'Organization updated', next.name);
  });
}

export function archiveOrg(id: string, tenantName: string): void {
  update((draft) => {
    const org = draft.orgs.find((o) => o.id === id);
    if (!org) return;
    draft.orgs = draft.orgs.filter((o) => o.id !== id);
    archiveItem(draft, 'org', org, org.name, tenantName);
    log(draft, 'Archived organization', org.name);
  });
}

export function addWorkspaces(drafts: readonly WorkspaceDraft[]): void {
  update((draft) => {
    const added: Workspace[] = drafts.map((d) => ({ id: uid('w_'), ...d }));
    draft.workspaces = [...draft.workspaces, ...added];
    log(draft, 'Workspace added', added.map((w) => w.name).join(', '));
  });
}

export function saveWorkspace(id: string, patch: WorkspaceDraft): void {
  update((draft) => {
    const ws = draft.workspaces.find((w) => w.id === id);
    if (!ws) return;
    const next: Workspace = {
      ...ws,
      orgId: patch.orgId || ws.orgId,
      name: patch.name.trim() || ws.name,
      city: patch.city.trim() || ws.city,
      tz: patch.tz || ws.tz,
      hours: patch.hours.trim() || ws.hours,
    };
    draft.workspaces = draft.workspaces.map((w) => (w.id === id ? next : w));
    log(draft, 'Workspace updated', next.name);
  });
}

export function archiveWorkspace(id: string, orgName: string): void {
  update((draft) => {
    const ws = draft.workspaces.find((w) => w.id === id);
    if (!ws) return;
    draft.workspaces = draft.workspaces.filter((w) => w.id !== id);
    archiveItem(draft, 'workspace', ws, ws.name, orgName);
    log(draft, 'Archived workspace', ws.name);
  });
}

export function saveUser(
  id: string | null,
  tenantId: string,
  fields: Pick<User, 'name' | 'email' | 'role' | 'scope'>,
): void {
  update((draft) => {
    if (id) {
      draft.users = draft.users.map((u) => (u.id === id ? { ...u, ...fields } : u));
      log(draft, 'User updated', `${fields.name} (${fields.role})`);
    } else {
      draft.users = [...draft.users, { id: uid('u_'), tenantId, status: 'Active', ...fields }];
      log(draft, 'User added', `${fields.name} (${fields.role})`);
    }
  });
}

export function archiveUser(id: string, tenantName: string): void {
  update((draft) => {
    const user = draft.users.find((u) => u.id === id);
    if (!user) return;
    draft.users = draft.users.filter((u) => u.id !== id);
    archiveItem(draft, 'user', user, user.name, `${tenantName} › ${user.scope}`);
    log(draft, 'Archived user', user.name);
  });
}
