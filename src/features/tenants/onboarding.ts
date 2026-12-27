import { log, uid, update } from '../../mock/store.ts';

export interface OnbOrg {
  name: string;
  key: string;
  comments: string;
}
export interface OnbWorkspace {
  orgIdx: number;
  name: string;
  city: string;
  tz: string;
  hours: string;
}
export interface OnbChannel {
  wsIdx: number;
  type: string;
  name: string;
  endpoint: string;
}
export interface OnbDraft {
  tName: string;
  tKey: string;
  country: string;
  address: string;
  plan: string;
  admin: string;
  orgs: OnbOrg[];
  workspaces: OnbWorkspace[];
  channels: OnbChannel[];
  orgDraft: OnbOrg;
  wsDraft: OnbWorkspace;
  chDraft: OnbChannel;
}

export const countries = ['India', 'Singapore', 'United States', 'United Kingdom', 'Japan'] as const;
export const plans = ['Enterprise', 'Growth', 'Starter'] as const;
export const channelTypes = ['WhatsApp', 'Web Chat', 'Email', 'Instagram'] as const;

/** Timezones that fit a region, as the template offers them. */
export function tzListForRegion(region: string | undefined): string[] {
  const r = (region ?? '').toLowerCase();
  if (r.includes('india')) return ['Asia/Kolkata'];
  if (r.includes('uk') || r.includes('united kingdom')) return ['Europe/London'];
  if (r.includes('us') || r.includes('united states') || r.includes('america'))
    return ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles'];
  if (r.includes('singapore')) return ['Asia/Singapore'];
  if (r.includes('china')) return ['Asia/Shanghai'];
  if (r.includes('japan')) return ['Asia/Tokyo'];
  if (r.includes('europe') || r.includes('germany') || r.includes('france'))
    return ['Europe/Berlin', 'Europe/Paris', 'Europe/London'];
  return ['UTC', 'Asia/Kolkata', 'Europe/London', 'America/New_York', 'Asia/Singapore'];
}

const emptyOrg = (): OnbOrg => ({ name: '', key: '', comments: '' });
const emptyWs = (country: string, orgIdx = 0): OnbWorkspace => ({
  orgIdx,
  name: '',
  city: '',
  tz: tzListForRegion(country)[0] ?? 'UTC',
  hours: '09:00–18:00 IST',
});
const emptyCh = (wsIdx = 0, type = 'WhatsApp'): OnbChannel => ({ wsIdx, type, name: '', endpoint: '' });

export const newDraft = (): OnbDraft => ({
  tName: '',
  tKey: '',
  country: 'India',
  address: '',
  plan: 'Enterprise',
  admin: '',
  orgs: [],
  workspaces: [],
  channels: [],
  orgDraft: emptyOrg(),
  wsDraft: emptyWs('India'),
  chDraft: emptyCh(),
});

const slug = (name: string) => name.trim().toLowerCase().replace(/\s+/g, '-');

/** Adds the typed organization to the list when it has a name; otherwise returns the draft as it is. */
export function flushOrg(d: OnbDraft): OnbDraft {
  const o = d.orgDraft;
  if (!o.name.trim()) return d;
  const org = { name: o.name.trim(), key: o.key.trim() || slug(o.name), comments: o.comments.trim() };
  return { ...d, orgs: [...d.orgs, org], orgDraft: emptyOrg() };
}

export function flushWorkspace(d: OnbDraft): OnbDraft {
  const w = d.wsDraft;
  if (!w.name.trim()) return d;
  const ws = {
    orgIdx: w.orgIdx,
    name: w.name.trim(),
    city: w.city.trim(),
    tz: w.tz,
    hours: w.hours.trim() || '09:00–18:00',
  };
  return { ...d, workspaces: [...d.workspaces, ws], wsDraft: { ...emptyWs(d.country, w.orgIdx) } };
}

export function flushChannel(d: OnbDraft): OnbDraft {
  const c = d.chDraft;
  if (!c.name.trim() || !c.endpoint.trim()) return d;
  const ch = { wsIdx: c.wsIdx, type: c.type, name: c.name.trim(), endpoint: c.endpoint.trim() };
  return { ...d, channels: [...d.channels, ch], chDraft: emptyCh(c.wsIdx, c.type) };
}

/** Writes the tenant, its organizations, workspaces and channels to the store. Returns the new tenant id. */
export function createTenant(d: OnbDraft): string {
  const tid = uid('t_');
  update((draft) => {
    draft.tenants = [
      {
        id: tid,
        name: d.tName.trim(),
        key: d.tKey.trim() || slug(d.tName),
        region: d.country,
        plan: d.plan,
        admin: d.admin.trim(),
        status: 'Active',
      },
      ...draft.tenants,
    ];
    const orgIds = d.orgs.map((org, i) => {
      const id = uid('o_');
      draft.orgs = [
        ...draft.orgs,
        { id, tenantId: tid, name: org.name || `Org ${i + 1}`, region: d.country },
      ];
      return id;
    });
    const wsIds = d.workspaces.map((ws, i) => {
      const id = uid('w_');
      draft.workspaces = [
        ...draft.workspaces,
        {
          id,
          orgId: orgIds[ws.orgIdx] ?? orgIds[0] ?? '',
          name: ws.name || `Workspace ${i + 1}`,
          city: ws.city,
          tz: ws.tz,
          hours: ws.hours,
        },
      ];
      return id;
    });
    d.channels.forEach((ch) => {
      draft.channels = [
        ...draft.channels,
        {
          id: uid('c_'),
          wsId: wsIds[ch.wsIdx] ?? wsIds[0] ?? '',
          name: ch.name || ch.type,
          type: ch.type,
          endpoint: ch.endpoint,
          status: 'Connected ✓',
        },
      ];
    });
    log(draft, 'Tenant onboarded', `${d.tName.trim()} (${tid})`);
  });
  return tid;
}
