// Mock data. Nothing here comes from a backend.
export interface Tenant {
  id: string;
  name: string;
  region: string;
  plan: string;
  status: 'Active' | 'Archived';
  seats: number;
}

export const tenants: readonly Tenant[] = [
  { id: 't1', name: 'Acme Retail', region: 'Europe', plan: 'Business', status: 'Active', seats: 8 },
  {
    id: 't2',
    name: 'Globex Travel',
    region: 'United States',
    plan: 'Enterprise',
    status: 'Active',
    seats: 45,
  },
  { id: 't3', name: 'Initech', region: 'Asia Pacific', plan: 'Business', status: 'Active', seats: 82 },
  { id: 't4', name: 'Umbrella Health', region: 'Europe', plan: 'Starter', status: 'Archived', seats: 29 },
  { id: 't5', name: 'Hooli', region: 'United States', plan: 'Enterprise', status: 'Active', seats: 66 },
];

export interface Agent {
  id: string;
  name: string;
  role: string;
  model: string;
  status: 'Active' | 'Draft' | 'Paused';
  budgetUsed: number;
  budgetCap: number;
  tools: readonly string[];
  scope: string;
}

export const agents: readonly Agent[] = [
  {
    id: 'a1',
    name: 'Triage',
    role: 'Front line',
    model: 'claude-sonnet-5-5',
    status: 'Active',
    budgetUsed: 84,
    budgetCap: 200,
    tools: ['Knowledge search', 'Handoff', 'Order lookup'],
    scope: 'All workspaces',
  },
  {
    id: 'a2',
    name: 'Billing helper',
    role: 'Specialist',
    model: 'claude-haiku-5-5',
    status: 'Draft',
    budgetUsed: 0,
    budgetCap: 100,
    tools: ['Invoice search'],
    scope: 'Billing',
  },
  {
    id: 'a3',
    name: 'Returns',
    role: 'Specialist',
    model: 'claude-sonnet-5-5',
    status: 'Paused',
    budgetUsed: 190,
    budgetCap: 200,
    tools: ['Order lookup', 'Refund request', 'Handoff', 'Knowledge search'],
    scope: 'Retail',
  },
];
