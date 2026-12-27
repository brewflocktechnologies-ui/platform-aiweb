import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import {
  Callout,
  Input,
  OptionCard,
  OptionCardGroup,
  PageHeader,
  Select,
  WizardCard,
  useToast,
} from '@brewflocktechnologies-ui/react-components';
import { activateChannel, CHANNEL_TYPES, pathOf } from '../features/channels/channels.ts';
import { useStore } from '../mock/store.ts';

const steps = [
  { id: 'target', title: 'Target & Type', description: 'Workspace & channel' },
  { id: 'configure', title: 'Configure', description: 'Endpoint & name' },
  { id: 'verify', title: 'Verify & Activate', description: 'Test & go live' },
];
const typeOrder = ['Web Chat', 'Email', 'WhatsApp', 'Instagram'].filter((t) =>
  (CHANNEL_TYPES as readonly string[]).includes(t),
);

/** The 3-step channel connection at `/channels/new`, optionally with `?tenant=&org=&ws=`. */
export function ChannelWizardPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const tenants = useStore((s) => s.tenants);
  const orgs = useStore((s) => s.orgs);
  const workspaces = useStore((s) => s.workspaces);
  const selectedTenantId = useStore((s) => s.selectedTenantId);

  const tenant =
    tenants.find((t) => t.id === params.get('tenant')) ?? tenants.find((t) => t.id === selectedTenantId);
  const tenantOrgs = useMemo(() => orgs.filter((o) => o.tenantId === tenant?.id), [orgs, tenant]);

  const [step, setStep] = useState(0);
  const [orgId, setOrgId] = useState(() => {
    const asked = params.get('org');
    const byWs = workspaces.find((w) => w.id === params.get('ws'))?.orgId;
    return [asked, byWs].find((id) => tenantOrgs.some((o) => o.id === id)) ?? tenantOrgs[0]?.id ?? '';
  });
  const orgWs = useMemo(() => workspaces.filter((w) => w.orgId === orgId), [workspaces, orgId]);
  const [pickedWs, setWsId] = useState(params.get('ws') ?? '');
  const wsId = orgWs.some((w) => w.id === pickedWs) ? pickedWs : (orgWs[0]?.id ?? '');
  const [type, setType] = useState('WhatsApp');
  const [name, setName] = useState('WhatsApp #3');
  const [endpoint, setEndpoint] = useState('+91 80 4000 1009');

  const path = pathOf({
    tenant,
    org: tenantOrgs.find((o) => o.id === orgId),
    workspace: orgWs.find((w) => w.id === wsId),
  });
  const canContinue = step === 0 ? Boolean(wsId) : Boolean(name.trim() && endpoint.trim());

  const finish = () => {
    if (!tenant) return;
    activateChannel(tenant.id, { wsId, type, name: name.trim(), endpoint: endpoint.trim() });
    toast.show({ title: 'Channel activated', tone: 'success' });
    const next = new URLSearchParams({ org: orgId, ws: wsId });
    navigate(`/tenant-channels?${next.toString()}`);
  };

  return (
    <div className="flex flex-col gap-l">
      <PageHeader title="Connect Channel" description="Connect a channel instance to a workspace." />
      <WizardCard
        steps={steps}
        current={step}
        onCurrentChange={setStep}
        stepperLabel="Connect a channel"
        completedLabel="Completed"
        formatStep={({ current, total, title }) => `Step ${current} of ${total}: ${title}`}
        backLabel="← Previous"
        nextLabel={step === 0 ? 'Continue →' : 'Verify →'}
        finishLabel="Activate Channel ✓"
        canContinue={canContinue}
        onFinish={finish}
        headingLevel={2}
      >
        {step === 0 ? (
          <>
            <h3 className="text-300 font-semibold">Select Target Workspace &amp; Channel Type</h3>
            <Callout>
              Tenant: <strong>{tenant ? tenant.name : 'Current Tenant'}</strong> (locked to active tenant)
            </Callout>
            <div className="grid grid-cols-1 gap-m sm:grid-cols-2">
              <Select
                label="01 · Organization"
                value={orgId || null}
                placeholder="No organizations"
                onValueChange={(v) => {
                  if (v) {
                    setOrgId(v);
                    setWsId('');
                  }
                }}
                options={tenantOrgs.map((o) => ({ value: o.id, label: o.name }))}
              />
              <Select
                label="02 · Workspace"
                value={wsId || null}
                placeholder="No workspaces"
                onValueChange={(v) => v && setWsId(v)}
                options={orgWs.map((w) => ({ value: w.id, label: w.name }))}
              />
            </div>
            <Callout tone="info">
              <strong>Target Path:</strong>{' '}
              {path && wsId ? path : 'Select a valid Organization › Workspace above'}
            </Callout>
            <OptionCardGroup label="Channel Type" hideLabel columns={2} value={type} onValueChange={setType}>
              {typeOrder.map((t) => (
                <OptionCard key={t} value={t} title={t} description={`Connect ${t} instance`} />
              ))}
            </OptionCardGroup>
          </>
        ) : null}
        {step === 1 ? (
          <>
            <h3 className="text-300 font-semibold">Configure {type}</h3>
            <Callout tone="info">
              <strong>Parent Hierarchy:</strong> {path}
            </Callout>
            <div className="grid grid-cols-1 gap-m sm:grid-cols-2">
              <Input label="Instance Name *" value={name} onChange={(e) => setName(e.target.value)} />
              <Input
                label="Endpoint / Handle / Number *"
                value={endpoint}
                onChange={(e) => setEndpoint(e.target.value)}
              />
            </div>
          </>
        ) : null}
        {step === 2 ? (
          <>
            <h3 className="text-300 font-semibold">Verify &amp; Activate</h3>
            <Callout tone="success" title="Connection Check Passed (200 OK · 28ms)">
              Path: {path} › <strong>{name}</strong> ({type}) · {endpoint}
            </Callout>
          </>
        ) : null}
      </WizardCard>
    </div>
  );
}
