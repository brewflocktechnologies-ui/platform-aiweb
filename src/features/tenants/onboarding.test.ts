import { beforeEach, describe, expect, it } from 'vitest';
import { getState, resetStore } from '../../mock/store.ts';
import {
  createTenant,
  flushChannel,
  flushOrg,
  flushWorkspace,
  newDraft,
  tzListForRegion,
  type OnbDraft,
} from './onboarding.ts';

describe('tzListForRegion', () => {
  it.each([
    ['India', ['Asia/Kolkata']],
    ['United Kingdom', ['Europe/London']],
    ['UK', ['Europe/London']],
    ['United States', ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles']],
    ['South America', ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles']],
    ['Singapore', ['Asia/Singapore']],
    ['China', ['Asia/Shanghai']],
    ['Japan', ['Asia/Tokyo']],
    ['Germany', ['Europe/Berlin', 'Europe/Paris', 'Europe/London']],
    ['europe', ['Europe/Berlin', 'Europe/Paris', 'Europe/London']],
    ['France', ['Europe/Berlin', 'Europe/Paris', 'Europe/London']],
    ['Mars', ['UTC', 'Asia/Kolkata', 'Europe/London', 'America/New_York', 'Asia/Singapore']],
    [undefined, ['UTC', 'Asia/Kolkata', 'Europe/London', 'America/New_York', 'Asia/Singapore']],
  ])('%s', (region, expected) => {
    expect(tzListForRegion(region)).toEqual(expected);
  });
});

describe('draft flushing', () => {
  it('starts with empty lists and India defaults', () => {
    const d = newDraft();
    expect(d).toMatchObject({ country: 'India', plan: 'Enterprise', orgs: [], workspaces: [], channels: [] });
    expect(d.wsDraft.tz).toBe('Asia/Kolkata');
  });

  it('flushOrg ignores an empty name', () => {
    const d = newDraft();
    expect(flushOrg(d)).toBe(d);
  });

  it('flushOrg adds a trimmed org with a slug key or the typed key', () => {
    const d = newDraft();
    d.orgDraft = { name: '  My Org  ', key: '', comments: ' hi ' };
    const next = flushOrg(d);
    expect(next.orgs).toEqual([{ name: 'My Org', key: 'my-org', comments: 'hi' }]);
    expect(next.orgDraft).toEqual({ name: '', key: '', comments: '' });
    next.orgDraft = { name: 'B', key: ' kb ', comments: '' };
    expect(flushOrg(next).orgs[1]?.key).toBe('kb');
  });

  it('flushWorkspace ignores an empty name and otherwise adds one, keeping the org index', () => {
    const d = newDraft();
    expect(flushWorkspace(d)).toBe(d);
    d.wsDraft = { orgIdx: 2, name: ' WS ', city: ' Pune ', tz: 'Asia/Kolkata', hours: '  ' };
    const next = flushWorkspace(d);
    expect(next.workspaces).toEqual([
      { orgIdx: 2, name: 'WS', city: 'Pune', tz: 'Asia/Kolkata', hours: '09:00–18:00' },
    ]);
    expect(next.wsDraft).toMatchObject({ orgIdx: 2, name: '' });
    d.wsDraft = { ...d.wsDraft, hours: '10:00–19:00' };
    expect(flushWorkspace(d).workspaces[0]?.hours).toBe('10:00–19:00');
  });

  it('flushChannel needs a name and an endpoint, and keeps workspace and type for the next one', () => {
    const d = newDraft();
    d.chDraft = { wsIdx: 1, type: 'Email', name: 'N', endpoint: '  ' };
    expect(flushChannel(d)).toBe(d);
    d.chDraft = { wsIdx: 1, type: 'Email', name: '', endpoint: 'e' };
    expect(flushChannel(d)).toBe(d);
    d.chDraft = { wsIdx: 1, type: 'Email', name: ' N ', endpoint: ' e@x ' };
    const next = flushChannel(d);
    expect(next.channels).toEqual([{ wsIdx: 1, type: 'Email', name: 'N', endpoint: 'e@x' }]);
    expect(next.chDraft).toEqual({ wsIdx: 1, type: 'Email', name: '', endpoint: '' });
  });
});

describe('createTenant', () => {
  beforeEach(() => resetStore());

  it('writes the tenant with its orgs, workspaces and channels and returns the id', () => {
    const d: OnbDraft = {
      ...newDraft(),
      tName: ' Acme ',
      tKey: '',
      admin: ' boss ',
      country: 'Japan',
      orgs: [
        { name: 'O1', key: 'o1', comments: '' },
        { name: '', key: '', comments: '' },
      ],
      workspaces: [
        { orgIdx: 1, name: 'W1', city: 'c', tz: 'Asia/Tokyo', hours: 'h' },
        { orgIdx: 9, name: '', city: 'c', tz: 'Asia/Tokyo', hours: 'h' },
      ],
      channels: [
        { wsIdx: 1, type: 'Email', name: 'C1', endpoint: 'e' },
        { wsIdx: 9, type: 'WhatsApp', name: '', endpoint: 'p' },
      ],
    };
    const tid = createTenant(d);
    const s = getState();
    expect(s.tenants[0]).toMatchObject({
      id: tid,
      name: 'Acme',
      key: 'acme',
      region: 'Japan',
      admin: 'boss',
      status: 'Active',
    });
    const orgs = s.orgs.filter((o) => o.tenantId === tid);
    expect(orgs.map((o) => o.name)).toEqual(['O1', 'Org 2']);
    const wss = s.workspaces.filter((w) => orgs.some((o) => o.id === w.orgId));
    expect(wss.map((w) => w.name)).toEqual(['W1', 'Workspace 2']);
    expect(wss[0]?.orgId).toBe(orgs[1]?.id);
    expect(wss[1]?.orgId).toBe(orgs[0]?.id);
    const chs = s.channels.filter((c) => wss.some((w) => w.id === c.wsId));
    expect(chs.map((c) => c.name)).toEqual(['C1', 'WhatsApp']);
    expect(chs[0]?.wsId).toBe(wss[1]?.id);
    expect(chs[1]?.wsId).toBe(wss[0]?.id);
    expect(chs[0]?.status).toBe('Connected ✓');
    expect(s.activity[0]?.action).toBe('Tenant onboarded');
  });

  it('uses the typed key and tolerates no orgs (empty parent ids)', () => {
    const tid = createTenant({
      ...newDraft(),
      tName: 'Solo',
      tKey: ' solo-key ',
      workspaces: [{ orgIdx: 0, name: 'W', city: '', tz: 'UTC', hours: '' }],
      channels: [{ wsIdx: 0, type: 'Email', name: 'C', endpoint: 'e' }],
    });
    expect(getState().tenants[0]).toMatchObject({ id: tid, key: 'solo-key' });
    const w = getState().workspaces.at(-1)!;
    expect(w.orgId).toBe('');
    expect(getState().channels.at(-1)?.wsId).toBe(w.id);
  });

  it('gives channels an empty workspace id when there are no workspaces', () => {
    createTenant({
      ...newDraft(),
      tName: 'X',
      channels: [{ wsIdx: 0, type: 'Email', name: 'C', endpoint: 'e' }],
    });
    expect(getState().channels.at(-1)?.wsId).toBe('');
  });
});
