import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import {
  Badge,
  Button,
  Callout,
  Card,
  ChipGroup,
  Input,
  OptionCard,
  OptionCardGroup,
  PageHeader,
  Select,
  Slider,
  Textarea,
  WizardCard,
  useToast,
} from '@brewflocktechnologies-ui/react-components';
import {
  AI_TEMPLATES,
  APPROVALS,
  CHANNELS,
  HANDLING_MODES,
  MAX_TURNS,
  ONBOARD_MODELS,
  TOOLS,
  TRIGGERS,
  applyTemplate,
  newDraft,
  sandboxResult,
  saveOnboarding,
  templateForBrief,
  tenantWorkspaces,
  type OnboardingDraft,
} from '../features/ai-agents/agents.ts';
import { IconLock } from '../icons.tsx';
import { selectedTenant, useStore } from '../mock/store.ts';

const steps = [
  { id: 'role', title: 'Role & Intent', description: 'Template or brief' },
  { id: 'scope', title: 'Scope & Reporting', description: 'Workspace & hierarchy' },
  { id: 'tools', title: 'Tools & Triggers', description: 'Events & capabilities' },
  { id: 'handling', title: 'Handling & Budget', description: 'Mode & spend cap' },
  { id: 'review', title: 'Review & Deploy', description: 'Verify & launch' },
];

const asOptions = (values: readonly string[]) => values.map((v) => ({ value: v, label: v }));

function Intro({ title, children }: Readonly<{ title: string; children: React.ReactNode }>) {
  return (
    <div className="mb-m">
      <p className="text-400 font-semibold">{title}</p>
      <p className="text-200 text-foreground-3">{children}</p>
    </div>
  );
}

function Fact({ label, value }: Readonly<{ label: string; value: string }>) {
  return (
    <p className="text-300">
      {label}: <strong>{value}</strong>
    </p>
  );
}

export function AiOnboardingPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const tenant = useStore(selectedTenant);
  const agents = useStore((s) => s.agents);
  const orgs = useStore((s) => s.orgs);
  const workspaces = useStore((s) => s.workspaces);
  const editId = params.get('edit') ?? '';
  const editing = useMemo(
    () => agents.find((a) => a.id === editId && a.tenantId === tenant?.id),
    [agents, editId, tenant?.id],
  );
  const [step, setStep] = useState(0);
  const [o, setO] = useState<OnboardingDraft>(() => newDraft(editing));
  const patch = (change: Partial<OnboardingDraft>) => setO((prev) => ({ ...prev, ...change }));

  if (!tenant) return <PageHeader title="AI Agent Onboarding" />;
  const peers = agents.filter((a) => a.tenantId === tenant.id && a.id !== editing?.id);
  const scopes = ['All Workspaces', ...tenantWorkspaces(orgs, workspaces, tenant.id).map((w) => w.name)];
  if (o.wsScope && !scopes.includes(o.wsScope)) scopes.push(o.wsScope);
  const reports = ['Tenant Owner', ...peers.map((p) => p.name)];

  const save = (asDraft: boolean) => {
    if (!o.name.trim()) {
      toast.show({ title: 'Enter an agent name', tone: 'warning' });
      setStep(0);
      return;
    }
    saveOnboarding(tenant.id, o, asDraft, editing?.id);
    toast.show({
      title: asDraft
        ? editing
          ? 'Saved as Draft ✓'
          : 'AI Agent saved as Draft ✓'
        : editing
          ? 'AI Agent updated ✓'
          : 'AI Agent deployed ✓',
      tone: 'success',
    });
    void navigate('/ai-agents');
  };

  const toggle = (field: 'channels' | 'triggers' | 'tools' | 'approvals') => (value: string[]) =>
    patch({ [field]: value });

  const autoDraft = () => {
    setO((prev) => ({
      ...applyTemplate(prev, templateForBrief(prev.mission)),
      mission: prev.mission.trim() || applyTemplate(prev, templateForBrief(prev.mission)).mission,
    }));
    toast.show({ title: 'Workflow & guardrails auto-drafted ✓', tone: 'success' });
  };

  const runSandbox = () => {
    const message = o.sbxPrompt.trim() || 'Test inquiry';
    patch({ sbxPrompt: message, sbxOut: sandboxResult(o, message) });
    toast.show({ title: 'Sandbox test passed ✓', tone: 'success' });
  };

  const abbr = (o.name || 'AI')
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const bodies = [
    <div key="role" className="flex flex-col gap-m">
      <Intro title="1. Pick a Role">Select a preset or customize below.</Intro>
      <OptionCardGroup
        label="Role presets"
        hideLabel
        columns={2}
        value={o.tpl}
        onValueChange={(key) => setO((prev) => applyTemplate(prev, key))}
      >
        {Object.entries(AI_TEMPLATES).map(([key, tpl]) => (
          <OptionCard key={key} value={key} title={tpl.label} description={tpl.role} />
        ))}
      </OptionCardGroup>
      <div className="grid grid-cols-2 gap-m">
        <Input label="Agent Name" required value={o.name} onChange={(e) => patch({ name: e.target.value })} />
        <Select
          label="Model"
          value={o.model}
          onValueChange={(v) => v && patch({ model: v })}
          options={asOptions(
            ONBOARD_MODELS.includes(o.model) ? ONBOARD_MODELS : [o.model, ...ONBOARD_MODELS],
          )}
        />
      </div>
      <Textarea
        label="Job Brief"
        rows={2}
        placeholder="What should this agent handle?"
        value={o.mission}
        onChange={(e) => patch({ mission: e.target.value })}
      />
      <div>
        <Button variant="secondary" size="small" onClick={autoDraft}>
          ✨ Auto-Draft
        </Button>
      </div>
    </div>,
    <div key="scope" className="flex flex-col gap-m">
      <Intro title="2. Scope & Reporting">Set workspace boundaries and reporting line.</Intro>
      <div>
        <Badge tone="info" icon={<IconLock />}>
          {tenant.name} ({tenant.id})
        </Badge>
      </div>
      <div className="grid grid-cols-2 gap-m">
        <Select
          label="Workspace Scope"
          value={o.wsScope}
          onValueChange={(v) => v && patch({ wsScope: v })}
          options={asOptions(scopes)}
        />
        <Select
          label="Reports To"
          value={o.reportsTo}
          onValueChange={(v) => v && patch({ reportsTo: v })}
          options={reports.map((r) => ({
            value: r,
            label: r === 'Tenant Owner' ? `Tenant Owner (${tenant.admin})` : r,
          }))}
        />
      </div>
      <ChipGroup
        label="Authorized Channels"
        multiple
        options={asOptions(CHANNELS)}
        value={o.channels}
        onValueChange={toggle('channels')}
      />
    </div>,
    <div key="tools" className="flex flex-col gap-m">
      <Intro title="3. Triggers & Tools">Select what starts the agent and which tools it can use.</Intro>
      <ChipGroup
        label="Triggers"
        multiple
        options={asOptions(TRIGGERS)}
        value={o.triggers}
        onValueChange={toggle('triggers')}
      />
      <ChipGroup
        label="Tools & Knowledge"
        multiple
        options={asOptions(TOOLS)}
        value={o.tools}
        onValueChange={toggle('tools')}
      />
    </div>,
    <div key="handling" className="flex flex-col gap-m">
      <Intro title="4. Handling Mode & Budget">
        Choose who handles conversations and set spend guardrails.
      </Intro>
      <OptionCardGroup
        label="Handling mode"
        hideLabel
        columns={3}
        value={o.autonomy}
        onValueChange={(v) => patch({ autonomy: v })}
      >
        {HANDLING_MODES.map((m) => (
          <OptionCard key={m.key} value={m.key} title={m.key} description={m.description} />
        ))}
      </OptionCardGroup>
      <ChipGroup
        label="Approval Gates"
        multiple
        options={asOptions(APPROVALS)}
        value={o.approvals}
        onValueChange={toggle('approvals')}
      />
      <div className="grid grid-cols-2 gap-m">
        <Slider
          label="Monthly Budget"
          min={50}
          max={1000}
          step={25}
          value={o.budgetCap}
          onValueChange={(v) => patch({ budgetCap: Array.isArray(v) ? v[0] : v })}
          format={{ style: 'currency', currency: 'USD', maximumFractionDigits: 0 }}
          hint="$50 to $1,000 a month"
        />
        <Select
          label="Max Actions / Thread"
          value={o.maxTurns}
          onValueChange={(v) => v && patch({ maxTurns: v })}
          options={asOptions(MAX_TURNS)}
        />
      </div>
    </div>,
    <div key="review" className="flex flex-col gap-m">
      <Intro title="5. Review & Deploy">
        {`Verify agent configuration and guardrails before deploying to ${tenant.name}.`}
      </Intro>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-m">
          <div className="flex items-center gap-m">
            <Badge tone="info" aria-hidden="true">
              {abbr}
            </Badge>
            <div>
              <p className="text-400 font-semibold">{o.name || 'New AI Agent'}</p>
              <p className="text-200 text-foreground-3">
                {o.role} · {o.model}
              </p>
            </div>
          </div>
          <Badge tone="info" icon={<IconLock />}>
            Isolated to {tenant.name} ({tenant.id})
          </Badge>
        </div>
      </Card>
      <div className="grid grid-cols-2 gap-m">
        <Card title="SCOPE & REPORTING" headingLevel={3}>
          <Fact label="Workspace" value={o.wsScope} />
          <Fact label="Reports To" value={o.reportsTo} />
          <Fact label="Channels" value={o.channels.join(', ') || 'None'} />
        </Card>
        <Card title="HANDLING & BUDGET" headingLevel={3}>
          <Fact label="Mode" value={o.autonomy} />
          <Fact label="Monthly Budget" value={`$${o.budgetCap}/mo`} />
          <Fact label="Max Actions" value={`${o.maxTurns} / thread`} />
        </Card>
      </div>
      <Card title="TRIGGERS, TOOLS & GUARDRAILS" headingLevel={3}>
        <Fact label="Triggers" value={o.triggers.join(', ') || 'None'} />
        <Fact label="Tools" value={o.tools.join(', ') || 'None'} />
        <Fact label="Approval Gates" value={o.approvals.join(', ') || 'None'} />
      </Card>
      <Card
        title="SANDBOX TEST"
        headingLevel={3}
        actions={
          o.sbxOut ? (
            <Badge tone="success">Sandbox Passed ✓</Badge>
          ) : (
            <Badge tone="info">Not Tested Yet</Badge>
          )
        }
      >
        <div className="flex items-end gap-s">
          <div className="grow">
            <Input
              label="Test customer message"
              placeholder="Enter test customer message..."
              value={o.sbxPrompt}
              onChange={(e) => patch({ sbxPrompt: e.target.value })}
            />
          </div>
          <Button variant="secondary" onClick={runSandbox}>
            ▶ Run Test
          </Button>
        </div>
        {o.sbxOut ? (
          <Callout tone="info" role="status" className="mt-s">
            <strong>Trace:</strong> Trigger matched ({o.sbxOut.trigger}) → Invoked {o.sbxOut.tool} → Mode:{' '}
            <strong>{o.sbxOut.mode}</strong>. <strong>Simulated Output:</strong> “Checked account history for
            your request regarding <em>{o.sbxOut.message}</em>. {o.sbxOut.tail}”
          </Callout>
        ) : null}
      </Card>
    </div>,
  ];

  return (
    <>
      <PageHeader
        title="AI Agent Onboarding"
        description={
          editing
            ? `Editing ${editing.name}. Mock data: nothing is sent to a server.`
            : 'Five short steps. Mock data: nothing is sent to a server.'
        }
      />
      <WizardCard
        steps={steps}
        current={step}
        onCurrentChange={setStep}
        stepperLabel="AI agent onboarding"
        completedLabel="Completed"
        formatStep={({ current, total, title }) => (
          <>
            Step {current} of {total}: {title}
          </>
        )}
        backLabel="← Previous"
        nextLabel="Continue →"
        finishLabel={editing ? 'Save Agent Config' : 'Deploy AI Agent ✓'}
        onFinish={() => save(false)}
        footerActions={
          step === steps.length - 1 ? (
            <Button variant="secondary" onClick={() => save(true)}>
              Save as Draft
            </Button>
          ) : undefined
        }
      >
        {bodies[step]}
      </WizardCard>
    </>
  );
}
