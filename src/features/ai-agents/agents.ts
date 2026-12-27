// AI agents of the selected tenant: the template's presets, options and the changes made to the mock store.
import { archiveItem } from '../archive/restore.ts';
import { log, uid, update, type AiAgent, type Org, type Workspace } from '../../mock/store.ts';

export interface AiTemplate {
  label: string;
  role: string;
  model: string;
  autonomy: string;
  budgetCap: number;
  triggers: string[];
  tools: string[];
  approvals: string[];
  mission: string;
}

export const AI_TEMPLATES: Record<string, AiTemplate> = {
  triage: {
    label: 'Support Triage Specialist',
    role: 'L1 Triage & Routing',
    model: 'Gemini 2.5 Flash',
    autonomy: 'AI Agent',
    budgetCap: 250,
    triggers: ['New Inbound Thread', 'SLA Breach (>15m)'],
    tools: ['Knowledge Base (RAG)', 'Ticket Tagging & Routing'],
    approvals: ['Escalate angry sentiment / VIPs'],
    mission: 'Classify inbound threads, answer FAQ queries from tenant KB, and route complex cases cleanly.',
  },
  billing: {
    label: 'Billing & Refunds Agent',
    role: 'Billing & Claims',
    model: 'Gemini 2.5 Pro',
    autonomy: 'AI + Human Agent',
    budgetCap: 200,
    triggers: ['Manual Escalation', 'Billing Intent'],
    tools: ['Order & Billing Lookup', 'Refund Execution'],
    approvals: ['Require approval for refunds > $50', 'Escalate angry sentiment / VIPs'],
    mission: 'Verify invoice history, check warranty terms, and draft scoped refunds with approval gates.',
  },
  diag: {
    label: 'Technical Diagnostics AI',
    role: 'Technical Diagnostics',
    model: 'Gemini 2.5 Pro',
    autonomy: 'AI + Human Agent',
    budgetCap: 350,
    triggers: ['New Inbound Thread', 'SLA Breach (>15m)'],
    tools: ['Telemetry Check', 'Knowledge Base (RAG)', 'CRM Sync'],
    approvals: ['Require approval before ticket close'],
    mission: 'Inspect device/API telemetry, correlate known incidents, and draft root-cause summaries.',
  },
  concierge: {
    label: 'Onboarding Concierge',
    role: 'Customer Onboarding',
    model: 'Gemini 2.5 Flash',
    autonomy: 'AI Agent',
    budgetCap: 150,
    triggers: ['New Tenant Signup'],
    tools: ['Knowledge Base (RAG)', 'CRM Sync'],
    approvals: ['Escalate angry sentiment / VIPs'],
    mission: 'Guide new customer admins through workspace setup, channel linking, and first-run checklists.',
  },
};

const DEFAULT_TEMPLATE = AI_TEMPLATES.triage as AiTemplate;

export const MODELS = ['Gemini 2.5 Flash', 'Gemini 2.5 Pro', 'GPT-4o', 'Claude 3.7 Sonnet'];
export const ONBOARD_MODELS = ['Gemini 2.5 Flash', 'Gemini 2.5 Pro', 'Claude 3.7 Sonnet'];
export const HANDLING_MODES = [
  { key: 'AI Agent', description: 'Handles & resolves autonomously' },
  { key: 'Human Agent', description: 'Routes to human; AI observes' },
  { key: 'AI + Human Agent', description: 'AI drafts; human approves actions' },
];
export const CHANNELS = ['WhatsApp', 'Web Chat', 'Email', 'Voice Support'];
export const TRIGGERS = [
  'New Inbound Thread',
  'SLA Breach (>15m)',
  'VIP Tag',
  'Manual Escalation',
  'New Tenant Signup',
];
export const TOOLS = [
  'Knowledge Base (RAG)',
  'Ticket Tagging & Routing',
  'Order & Billing Lookup',
  'Refund Execution',
  'Telemetry Check',
  'CRM Sync',
];
export const APPROVALS = [
  'Require approval for refunds > $50',
  'Escalate angry sentiment / VIPs',
  'Require approval before ticket close',
];
export const MAX_TURNS = ['5', '10', '20', 'Unlimited'];

/** Workspace names of a tenant (through its organizations). */
export const tenantWorkspaces = (orgs: Org[], workspaces: Workspace[], tenantId: string) => {
  const orgIds = orgs.filter((o) => o.tenantId === tenantId).map((o) => o.id);
  return workspaces.filter((w) => orgIds.includes(w.orgId));
};

export interface EditValues {
  name: string;
  role: string;
  model: string;
  scope: string;
  autonomy: string;
  budgetCap: number;
  status: AiAgent['status'];
}

export function saveAgentEdit(id: string, values: EditValues): void {
  update((draft) => {
    draft.agents = draft.agents.map((a) => (a.id === id ? { ...a, ...values } : a));
    log(draft, 'Updated AI agent', `${values.name} (${values.status})`);
  });
}

/** Pause an active agent, or resume a paused one. Returns the new status. */
export function toggleAgent(agent: AiAgent): AiAgent['status'] {
  const status = agent.status === 'Active' ? 'Paused' : 'Active';
  update((draft) => {
    draft.agents = draft.agents.map((a) => (a.id === agent.id ? { ...a, status } : a));
    log(draft, status === 'Active' ? 'Resumed AI agent' : 'Paused AI agent', agent.name);
  });
  return status;
}

export function archiveAgent(agent: AiAgent): void {
  update((draft) => {
    const tenant = draft.tenants.find((t) => t.id === agent.tenantId);
    draft.agents = draft.agents.filter((a) => a.id !== agent.id);
    archiveItem(draft, 'agent', agent, agent.name, `${tenant?.name ?? ''} › ${agent.scope}`);
    log(draft, 'Archived AI agent', agent.name);
  });
}

export interface OnboardingDraft {
  tpl: string;
  name: string;
  role: string;
  model: string;
  mission: string;
  wsScope: string;
  reportsTo: string;
  channels: string[];
  triggers: string[];
  tools: string[];
  autonomy: string;
  approvals: string[];
  budgetCap: number;
  maxTurns: string;
  sbxPrompt: string;
  sbxOut: { trigger: string; tool: string; mode: string; message: string; tail: string } | null;
}

export function newDraft(agent?: AiAgent): OnboardingDraft {
  const base: OnboardingDraft = {
    tpl: 'triage',
    ...pickTemplate('triage'),
    wsScope: 'All Workspaces',
    reportsTo: 'Tenant Owner',
    channels: ['WhatsApp', 'Web Chat'],
    maxTurns: '10',
    sbxPrompt: 'Hi, I was charged twice on invoice #4021',
    sbxOut: null,
  } as OnboardingDraft;
  if (!agent) return base;
  return {
    ...base,
    name: agent.name,
    role: agent.role || 'Specialized Agent',
    model: agent.model || 'Gemini 2.5 Flash',
    mission: agent.mission || '',
    wsScope: agent.scope || 'All Workspaces',
    reportsTo: agent.reportsTo || 'Tenant Owner',
    triggers: agent.triggers.length ? [...agent.triggers] : ['New Inbound Thread'],
    tools: agent.tools.length ? [...agent.tools] : ['Knowledge Base (RAG)'],
    autonomy: agent.autonomy || 'Human-in-the-Loop',
    approvals: ['Require approval for refunds > $50', 'Escalate angry sentiment / VIPs'],
    budgetCap: agent.budgetCap || 250,
  };
}

function pickTemplate(key: string) {
  const tpl = AI_TEMPLATES[key] ?? DEFAULT_TEMPLATE;
  return {
    name: tpl.label,
    role: tpl.role,
    model: tpl.model,
    mission: tpl.mission,
    autonomy: tpl.autonomy,
    budgetCap: tpl.budgetCap,
    triggers: [...tpl.triggers],
    tools: [...tpl.tools],
    approvals: [...tpl.approvals],
  };
}

export const applyTemplate = (draft: OnboardingDraft, key: string): OnboardingDraft => ({
  ...draft,
  tpl: key,
  ...pickTemplate(key),
});

/** The template's keyword guess for "Auto-Draft". */
export function templateForBrief(brief: string): string {
  const txt = brief.toLowerCase();
  if (/refund|bill|invoice/.test(txt)) return 'billing';
  if (/debug|log|diag|tech/.test(txt)) return 'diag';
  if (/onboard|welcome|setup/.test(txt)) return 'concierge';
  return 'triage';
}

export function sandboxResult(o: OnboardingDraft, message: string): NonNullable<OnboardingDraft['sbxOut']> {
  return {
    trigger: o.triggers[0] ?? 'Inbound',
    tool: o.tools[0] ?? 'Knowledge Base (RAG)',
    mode: o.autonomy,
    message,
    tail:
      o.autonomy === 'AI + Human Agent'
        ? 'Drafted resolution for supervisor approval.'
        : `Ready to respond within $${o.budgetCap}/mo cap.`,
  };
}

/** Create (or, with `editId`, change) the agent. */
export function saveOnboarding(
  tenantId: string,
  o: OnboardingDraft,
  asDraft: boolean,
  editId?: string,
): void {
  // The mock store has no "Draft" status: a draft is kept as a paused agent.
  const status: AiAgent['status'] = asDraft ? 'Paused' : 'Active';
  const payload = {
    tenantId,
    name: o.name.trim(),
    role: o.role,
    model: o.model,
    scope: o.wsScope,
    reportsTo: o.reportsTo,
    autonomy: o.autonomy,
    budgetCap: o.budgetCap,
    tools: [...o.tools],
    triggers: [...o.triggers],
    mission: o.mission,
    status,
  };
  update((draft) => {
    if (editId && draft.agents.some((a) => a.id === editId)) {
      draft.agents = draft.agents.map((a) => (a.id === editId ? { ...a, ...payload } : a));
      log(draft, 'Updated AI agent', `${payload.name} (${status})`);
    } else {
      draft.agents = [...draft.agents, { id: uid('ai'), budgetUsed: 0, resolvedRate: 'New', ...payload }];
      log(draft, asDraft ? 'Saved AI agent draft' : 'Deployed AI agent', payload.name);
    }
  });
}
