// The app's mock backend: one in-memory store, the data of the template. Nothing here comes from a server and it
// resets on reload. Features change it with `update`; components read it with `useStore`.
import { useSyncExternalStore } from 'react';

export interface Tenant {
  id: string;
  name: string;
  key: string;
  region: string;
  plan: string;
  admin: string;
  status: 'Active' | 'Inactive' | 'Trial' | 'Suspend' | 'Archived';
}
export interface Org {
  id: string;
  tenantId: string;
  name: string;
  region: string;
  /** The identifier and comments typed in the Add Organization dialog. */
  key?: string;
  comments?: string;
}
export interface Workspace {
  id: string;
  orgId: string;
  name: string;
  city: string;
  tz: string;
  hours: string;
}
export interface Channel {
  id: string;
  wsId: string;
  name: string;
  type: string;
  endpoint: string;
  status: string;
}
export interface User {
  id: string;
  tenantId: string;
  name: string;
  email: string;
  role: string;
  scope: string;
  status: 'Active' | 'Invited';
}
export interface AiAgent {
  id: string;
  tenantId: string;
  name: string;
  role: string;
  model: string;
  scope: string;
  reportsTo: string;
  autonomy: string;
  budgetCap: number;
  budgetUsed: number;
  resolvedRate: string;
  tools: string[];
  triggers: string[];
  mission: string;
  status: 'Active' | 'Paused' | 'Draft';
}
export interface ChatMessage {
  from: 'customer' | 'agent' | 'note';
  text: string;
}
export interface Thread {
  id: string;
  tenantId: string;
  customer: string;
  channel: string;
  status: 'Needs Reply' | 'AI Handling' | 'Resolved';
  /** Minutes the customer has been waiting. */
  wait: number;
  messages: ChatMessage[];
  archived: boolean;
}
export interface Activity {
  actor: string;
  action: string;
  target: string;
  time: string;
}
/** Something archived: the item as it was, so it can be restored. */
export interface Archived {
  id: string;
  kind: 'tenant' | 'org' | 'workspace' | 'channel' | 'user' | 'agent';
  label: string;
  detail: string;
  archivedAt: string;
  item: Tenant | Org | Workspace | Channel | User | AiAgent;
}

export interface State {
  /** The tenant the "Manage tenants" screens show. */
  selectedTenantId: string;
  tenants: Tenant[];
  orgs: Org[];
  workspaces: Workspace[];
  channels: Channel[];
  users: User[];
  agents: AiAgent[];
  threads: Thread[];
  archived: Archived[];
  activity: Activity[];
}

const initial = (): State => ({
  selectedTenantId: 't_tesla',
  tenants: [
    {
      id: 't_tesla',
      name: 'Tesla',
      key: 'tesla',
      region: 'India',
      plan: 'Enterprise',
      admin: 'Alex Morgan',
      status: 'Active',
    },
    {
      id: 't_spacex',
      name: 'SpaceX',
      key: 'spacex',
      region: 'United States',
      plan: 'Enterprise',
      admin: 'Elena Vance',
      status: 'Active',
    },
    {
      id: 't_nova',
      name: 'Nova Health',
      key: 'nova-health',
      region: 'Singapore',
      plan: 'Growth',
      admin: 'Liam Tan',
      status: 'Trial',
    },
  ],
  orgs: [
    { id: 'o_in', tenantId: 't_tesla', name: 'Tesla India', region: 'India' },
    { id: 'o_uk', tenantId: 't_tesla', name: 'Tesla UK', region: 'United Kingdom' },
    { id: 'o_sl', tenantId: 't_spacex', name: 'Starlink', region: 'United States' },
  ],
  workspaces: [
    {
      id: 'w_blr',
      orgId: 'o_in',
      name: 'Bangalore',
      city: 'Bengaluru',
      tz: 'Asia/Kolkata',
      hours: '09:00–18:00 IST',
    },
    {
      id: 'w_chn',
      orgId: 'o_in',
      name: 'Chennai',
      city: 'Chennai',
      tz: 'Asia/Kolkata',
      hours: '09:00–18:00 IST',
    },
    {
      id: 'w_lon',
      orgId: 'o_uk',
      name: 'London Care',
      city: 'London',
      tz: 'Europe/London',
      hours: '08:00–17:00 GMT',
    },
  ],
  channels: [
    {
      id: 'c1',
      wsId: 'w_blr',
      name: 'Web Chat',
      type: 'Web Chat',
      endpoint: 'tesla.com/in',
      status: 'Connected',
    },
    {
      id: 'c2',
      wsId: 'w_blr',
      name: 'WhatsApp #1',
      type: 'WhatsApp',
      endpoint: '+91 80 4000 1001',
      status: 'Connected',
    },
    {
      id: 'c3',
      wsId: 'w_blr',
      name: 'Support Email',
      type: 'Email',
      endpoint: 'support@tesla.in',
      status: 'Connected',
    },
  ],
  users: [
    {
      id: 'u1',
      tenantId: 't_tesla',
      name: 'Alex Morgan',
      email: 'alex@tesla.com',
      role: 'Tenant Owner',
      scope: 'All Orgs',
      status: 'Active',
    },
    {
      id: 'u2',
      tenantId: 't_tesla',
      name: 'Mason Brooks',
      email: 'mason@tesla.com',
      role: 'Org Admin',
      scope: 'Tesla India',
      status: 'Active',
    },
    {
      id: 'u3',
      tenantId: 't_tesla',
      name: 'Emily Carter',
      email: 'emily@tesla.com',
      role: 'Workspace Admin',
      scope: 'Bangalore',
      status: 'Active',
    },
  ],
  agents: [
    {
      id: 'ai1',
      tenantId: 't_tesla',
      name: 'Tesla Support Triage AI',
      role: 'L1 Triage & Routing',
      model: 'Gemini 2.5 Flash',
      scope: 'Bangalore, Chennai',
      reportsTo: 'Tenant Owner',
      autonomy: 'AI Agent',
      budgetCap: 300,
      budgetUsed: 142,
      resolvedRate: '94%',
      tools: ['Knowledge Base (RAG)', 'Ticket Tagging'],
      triggers: ['New Inbound Thread'],
      mission: 'Resolves charging & service FAQs autonomously and routes hardware faults.',
      status: 'Active',
    },
    {
      id: 'ai2',
      tenantId: 't_tesla',
      name: 'Charger Warranty & Refunds',
      role: 'Billing & Claims',
      model: 'Gemini 2.5 Pro',
      scope: 'London Care',
      reportsTo: 'Tesla Support Triage AI',
      autonomy: 'AI + Human Agent',
      budgetCap: 200,
      budgetUsed: 86,
      resolvedRate: '89%',
      tools: ['Order & Billing Lookup', 'Refund Execution'],
      triggers: ['Manual Escalation', 'VIP Tag'],
      mission: 'Verifies warranty eligibility and drafts scoped refunds for supervisor sign-off.',
      status: 'Active',
    },
    {
      id: 'ai3',
      tenantId: 't_spacex',
      name: 'Starlink Diagnostics AI',
      role: 'Technical Diagnostics',
      model: 'Gemini 2.5 Pro',
      scope: 'Starlink Care',
      reportsTo: 'Tenant Owner',
      autonomy: 'AI + Human Agent',
      budgetCap: 400,
      budgetUsed: 195,
      resolvedRate: '91%',
      tools: ['Telemetry Check', 'Knowledge Base (RAG)'],
      triggers: ['New Inbound Thread', 'SLA Breach (>15m)'],
      mission: 'Runs dish telemetry diagnostics and prepares root-cause summaries.',
      status: 'Active',
    },
  ],
  threads: [
    {
      id: 'th1',
      tenantId: 't_tesla',
      customer: 'Sarah Jenkins',
      channel: 'WhatsApp #1',
      status: 'Needs Reply',
      wait: 18,
      archived: false,
      messages: [
        { from: 'customer', text: 'Hi, I need to update my Model Y delivery pin code.' },
        { from: 'customer', text: '560001 — please connect me to support.' },
      ],
    },
    {
      id: 'th2',
      tenantId: 't_tesla',
      customer: 'Daniel Hayes',
      channel: 'WhatsApp #2',
      status: 'Needs Reply',
      wait: 24,
      archived: false,
      messages: [{ from: 'customer', text: 'Is test drive available in Chennai this weekend?' }],
    },
    {
      id: 'th3',
      tenantId: 't_tesla',
      customer: 'Hannah Reed',
      channel: 'Web Chat',
      status: 'AI Handling',
      wait: 3,
      archived: false,
      messages: [
        { from: 'customer', text: 'What is the warranty on Wall Connector?' },
        { from: 'agent', text: 'AI: 4-year residential warranty.' },
      ],
    },
    {
      id: 'th4',
      tenantId: 't_tesla',
      customer: 'Priya Nair',
      channel: 'Support Email',
      status: 'Resolved',
      wait: 0,
      archived: true,
      messages: [
        { from: 'customer', text: 'My charger shows a red light after the update.' },
        {
          from: 'agent',
          text: 'Please restart it from the app. That clears the fault after a firmware update.',
        },
        { from: 'customer', text: 'That worked, thank you.' },
      ],
    },
  ],
  archived: [],
  activity: [
    {
      actor: 'Alex Morgan',
      action: 'Channel connected',
      target: 'Tesla › Tesla India › Bangalore › WhatsApp #1',
      time: '4m ago',
    },
    {
      actor: 'Alex Morgan',
      action: 'Workspace added',
      target: 'Tesla › Tesla India › Bangalore',
      time: '12m ago',
    },
    { actor: 'Alex Morgan', action: 'Tenant onboarded', target: 'Tesla (t_tesla)', time: '18m ago' },
  ],
});

let state: State = initial();
const listeners = new Set<() => void>();

export const getState = (): State => state;

/** Change the store. `change` gets a copy of the state to mutate; arrays are replaced, never edited in place. */
export function update(change: (draft: State) => void): void {
  const draft: State = { ...state };
  change(draft);
  state = draft;
  listeners.forEach((notify) => notify());
}

export function resetStore(): void {
  state = initial();
  listeners.forEach((notify) => notify());
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => listeners.delete(notify);
};

/** Read a slice. Return a value that is stable between changes (a field of the state, not a new array). */
export const useStore = <T>(select: (s: State) => T): T =>
  useSyncExternalStore(subscribe, () => select(state));

let counter = 0;
export const uid = (prefix: string): string =>
  `${prefix}${Date.now().toString(36)}${(counter++).toString(36)}`;

/** Add a line to the audit trail. Call inside `update`. */
export function log(draft: State, action: string, target: string, actor = 'Alex Morgan'): void {
  draft.activity = [{ actor, action, target, time: 'just now' }, ...draft.activity];
}

export const selectedTenant = (s: State): Tenant | undefined =>
  s.tenants.find((t) => t.id === s.selectedTenantId);
