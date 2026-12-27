import { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Badge,
  Button,
  Callout,
  DataTable,
  Input,
  PageHeader,
  Select,
  WizardCard,
  useToast,
  type DataTableColumn,
} from '@brewflocktechnologies-ui/react-components';
import {
  channelTypes,
  countries,
  createTenant,
  flushChannel,
  flushOrg,
  flushWorkspace,
  newDraft,
  plans,
  tzListForRegion,
  type OnbDraft,
} from '../features/tenants/onboarding.ts';
import { IconPlus, IconTrash } from '../icons.tsx';

const steps = [
  { id: 'tenant', title: 'Tenant', description: 'Identity & plan' },
  { id: 'organization', title: 'Organization', description: 'Business units' },
  { id: 'workspace', title: 'Workspace', description: 'Locations & hours' },
  { id: 'channels', title: 'Channels', description: 'Omnichannel setup' },
  { id: 'review', title: 'Review', description: 'Confirm & create' },
];

const options = (values: readonly string[]) => values.map((v) => ({ value: v, label: v }));

function RemoveButton({ label, onClick }: Readonly<{ label: string; onClick: () => void }>) {
  return <Button variant="ghost" aria-label={label} icon={<IconTrash />} onClick={onClick} />;
}

function StepHead({ tenant, action }: Readonly<{ tenant: string; action: React.ReactNode }>) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-s">
      <Badge>{tenant || 'New Tenant'}</Badge>
      {action}
    </div>
  );
}

export function TenantOnboardingPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [d, setD] = useState<OnbDraft>(newDraft);
  const patch = (change: Partial<OnbDraft>) => setD((prev) => ({ ...prev, ...change }));

  const addOrg = () => {
    if (!d.orgDraft.name.trim())
      return toast.show({ title: 'Enter Organization Name first', tone: 'warning' });
    setD(flushOrg(d));
  };
  const addWs = () => {
    if (!d.wsDraft.name.trim()) return toast.show({ title: 'Enter Workspace Name first', tone: 'warning' });
    setD(flushWorkspace(d));
  };
  const addCh = () => {
    if (!d.chDraft.name.trim() || !d.chDraft.endpoint.trim())
      return toast.show({ title: 'Enter Instance Name and Endpoint', tone: 'warning' });
    setD(flushChannel(d));
  };

  // Going forward adds what is typed in the step, as the template does.
  const goTo = (index: number) => {
    if (index > step) {
      if (step === 1) setD(flushOrg(d));
      if (step === 2) setD(flushWorkspace(d));
      if (step === 3) setD(flushChannel(d));
    }
    setStep(index);
  };

  const finish = () => {
    createTenant(d);
    toast.show({ title: 'Tenant created ✓', tone: 'success' });
    void navigate('/tenants');
  };

  const orgCols: DataTableColumn<OnbDraft['orgs'][number] & { i: number }>[] = [
    { id: 'name', header: 'Organization', cell: (o) => <strong className="font-semibold">{o.name}</strong> },
    { id: 'key', header: 'Identifier', accessor: 'key' },
    { id: 'comments', header: 'Comments', cell: (o) => o.comments || '—' },
    {
      id: 'action',
      header: 'Action',
      cell: (o) => (
        <RemoveButton
          label={`Delete organization ${o.name}`}
          onClick={() => patch({ orgs: d.orgs.filter((_, i) => i !== o.i) })}
        />
      ),
    },
  ];
  const wsCols: DataTableColumn<OnbDraft['workspaces'][number] & { i: number }>[] = [
    {
      id: 'name',
      header: 'Workspace',
      cell: (w) => (
        <>
          <strong className="font-semibold">{w.name}</strong>
          <div className="text-200 text-foreground-3">{w.city || '—'}</div>
        </>
      ),
    },
    { id: 'org', header: 'Organization', cell: (w) => d.orgs[w.orgIdx]?.name ?? 'Org' },
    {
      id: 'tz',
      header: 'Timezone & hours',
      cell: (w) => (
        <>
          {w.tz}
          <div className="text-200 text-foreground-3">{w.hours}</div>
        </>
      ),
    },
    {
      id: 'action',
      header: 'Action',
      cell: (w) => (
        <RemoveButton
          label={`Delete workspace ${w.name}`}
          onClick={() => patch({ workspaces: d.workspaces.filter((_, i) => i !== w.i) })}
        />
      ),
    },
  ];
  const chCols: DataTableColumn<OnbDraft['channels'][number] & { i: number }>[] = [
    {
      id: 'name',
      header: 'Channel',
      cell: (c) => (
        <>
          <strong className="font-semibold">{c.name}</strong>
          <div className="text-200 text-foreground-3">{c.endpoint}</div>
        </>
      ),
    },
    { id: 'type', header: 'Type', accessor: 'type' },
    { id: 'ws', header: 'Workspace', cell: (c) => d.workspaces[c.wsIdx]?.name ?? 'Workspace' },
    {
      id: 'action',
      header: 'Action',
      cell: (c) => (
        <RemoveButton
          label={`Delete channel ${c.name}`}
          onClick={() => patch({ channels: d.channels.filter((_, i) => i !== c.i) })}
        />
      ),
    },
  ];

  const indexed = <T,>(list: T[]) => list.map((item, i) => ({ ...item, i }));

  let body: React.ReactNode;
  if (step === 0) {
    body = (
      <div className="grid grid-cols-2 gap-m">
        <Input
          label="Tenant Name *"
          placeholder="e.g. Acme Corp"
          value={d.tName}
          onChange={(e) => patch({ tName: e.target.value })}
        />
        <Input
          label="Tenant Identifier *"
          placeholder="e.g. acme-corp"
          value={d.tKey}
          onChange={(e) => patch({ tKey: e.target.value })}
        />
        <Select
          label="Country"
          value={d.country}
          onValueChange={(v) =>
            v && patch({ country: v, wsDraft: { ...d.wsDraft, tz: tzListForRegion(v)[0] ?? 'UTC' } })
          }
          options={options(countries)}
        />
        <Input
          label="Tenant Address"
          placeholder="Street, City, Postal Code"
          value={d.address}
          onChange={(e) => patch({ address: e.target.value })}
        />
        <Select
          label="Plan"
          value={d.plan}
          onValueChange={(v) => v && patch({ plan: v })}
          options={options(plans)}
        />
        <Input
          label="Primary Admin"
          placeholder="e.g. Emily Carter"
          value={d.admin}
          onChange={(e) => patch({ admin: e.target.value })}
        />
      </div>
    );
  } else if (step === 1) {
    const o = d.orgDraft;
    body = (
      <>
        <StepHead
          tenant={d.tName}
          action={
            <Button variant="primary" size="small" icon={<IconPlus />} onClick={addOrg}>
              Add Organization
            </Button>
          }
        />
        <div className="grid grid-cols-3 gap-m">
          <Input
            label="Organization Name *"
            placeholder="e.g. Acme India"
            value={o.name}
            onChange={(e) => patch({ orgDraft: { ...o, name: e.target.value } })}
          />
          <Input
            label="Identifier *"
            placeholder="e.g. acme-india"
            value={o.key}
            onChange={(e) => patch({ orgDraft: { ...o, key: e.target.value } })}
          />
          <Input
            label="Comments"
            placeholder="Optional notes"
            value={o.comments}
            onChange={(e) => patch({ orgDraft: { ...o, comments: e.target.value } })}
          />
        </div>
        {d.orgs.length ? (
          <DataTable
            caption="Organizations"
            hideCaption
            columns={orgCols}
            rows={indexed(d.orgs)}
            getRowId={(r) => String(r.i)}
          />
        ) : null}
      </>
    );
  } else if (step === 2) {
    const w = d.wsDraft;
    body = (
      <>
        <StepHead
          tenant={d.tName}
          action={
            <Button variant="primary" size="small" icon={<IconPlus />} onClick={addWs}>
              Add Workspace
            </Button>
          }
        />
        <div className="grid grid-cols-3 gap-m">
          <Select
            label="Organization"
            value={String(w.orgIdx)}
            onValueChange={(v) => v && patch({ wsDraft: { ...w, orgIdx: Number(v) } })}
            options={d.orgs.map((org, i) => ({ value: String(i), label: org.name || `Org ${i + 1}` }))}
          />
          <Input
            label="Workspace Name *"
            placeholder="e.g. Mumbai Hub"
            value={w.name}
            onChange={(e) => patch({ wsDraft: { ...w, name: e.target.value } })}
          />
          <Input
            label="City"
            placeholder="Mumbai"
            value={w.city}
            onChange={(e) => patch({ wsDraft: { ...w, city: e.target.value } })}
          />
          <Select
            label="Timezone"
            value={w.tz}
            onValueChange={(v) => v && patch({ wsDraft: { ...w, tz: v } })}
            options={options(tzListForRegion(d.country))}
          />
          <Input
            className="col-span-2"
            label="Support hours"
            placeholder="09:00–18:00 IST"
            value={w.hours}
            onChange={(e) => patch({ wsDraft: { ...w, hours: e.target.value } })}
          />
        </div>
        {d.workspaces.length ? (
          <DataTable
            caption="Workspaces"
            hideCaption
            columns={wsCols}
            rows={indexed(d.workspaces)}
            getRowId={(r) => String(r.i)}
          />
        ) : null}
      </>
    );
  } else if (step === 3) {
    const c = d.chDraft;
    body = (
      <>
        <StepHead
          tenant={d.tName}
          action={
            <Button variant="primary" size="small" icon={<IconPlus />} onClick={addCh}>
              Add Channel
            </Button>
          }
        />
        <div className="grid grid-cols-2 gap-m">
          <Select
            label="Workspace"
            value={String(c.wsIdx)}
            onValueChange={(v) => v && patch({ chDraft: { ...c, wsIdx: Number(v) } })}
            options={d.workspaces.map((ws, i) => ({ value: String(i), label: ws.name || `WS ${i + 1}` }))}
          />
          <Select
            label="Channel Type"
            value={c.type}
            onValueChange={(v) => v && patch({ chDraft: { ...c, type: v } })}
            options={options(channelTypes)}
          />
          <Input
            label="Instance Name *"
            placeholder="WhatsApp Support"
            value={c.name}
            onChange={(e) => patch({ chDraft: { ...c, name: e.target.value } })}
          />
          <Input
            label="Endpoint *"
            placeholder="+91 22 4000 1001"
            value={c.endpoint}
            onChange={(e) => patch({ chDraft: { ...c, endpoint: e.target.value } })}
          />
        </div>
        {d.channels.length ? (
          <DataTable
            caption="Channels"
            hideCaption
            columns={chCols}
            rows={indexed(d.channels)}
            getRowId={(r) => String(r.i)}
          />
        ) : null}
      </>
    );
  } else {
    body = (
      <>
        <StepHead
          tenant={d.tName}
          action={
            <Badge>
              {d.orgs.length} Org · {d.workspaces.length} WS · {d.channels.length} Channels
            </Badge>
          }
        />
        <div className="flex flex-col gap-m rounded-large border-thin border-stroke-2 p-l">
          <div className="flex flex-wrap items-center justify-between gap-s">
            <div>
              <div className="font-semibold">{d.tName || 'Untitled Tenant'}</div>
              <div className="text-200 text-foreground-3">
                {d.tKey || 'tenant-id'} · {d.country}
                {d.admin ? ` · ${d.admin}` : ''}
              </div>
            </div>
            <Badge>{d.plan}</Badge>
          </div>
          {d.orgs.length ? (
            d.orgs.map((org, oi) => (
              <div
                key={`${org.key}-${oi}`}
                className="flex flex-col gap-xs rounded-medium border-thin border-stroke-2 p-m"
              >
                <div>
                  <Badge>ORG</Badge> <strong className="font-semibold">{org.name}</strong>{' '}
                  <span className="text-200 text-foreground-3">({org.key})</span>
                </div>
                {d.workspaces.map((ws, wi) =>
                  ws.orgIdx === oi ? (
                    <div key={`${ws.name}-${wi}`} className="ms-m flex flex-col gap-xs">
                      <div>
                        <Badge>WS</Badge> <strong className="font-semibold">{ws.name}</strong>{' '}
                        <span className="text-200 text-foreground-3">
                          · {ws.city || '—'} · {ws.tz}
                        </span>
                      </div>
                      {d.channels
                        .filter((c) => c.wsIdx === wi)
                        .map((c, ci) => (
                          <div key={`${c.name}-${ci}`} className="ms-m flex items-center gap-xs text-200">
                            <Badge>{c.type}</Badge>
                            <span>{c.name}</span>
                            <span className="text-foreground-3">({c.endpoint})</span>
                          </div>
                        ))}
                    </div>
                  ) : null,
                )}
              </div>
            ))
          ) : (
            <Callout tone="info">
              No organizations added yet. You can create the tenant now or click ← Previous to add hierarchy
              items.
            </Callout>
          )}
        </div>
      </>
    );
  }

  return (
    <div className="flex flex-col gap-l">
      <PageHeader title="Add Tenant" />
      <WizardCard
        steps={steps}
        current={step}
        onCurrentChange={goTo}
        stepperLabel="Create a tenant"
        completedLabel="Completed"
        formatStep={({ current, total, title }) => `STEP ${current} OF ${total}: ${title}`}
        backLabel="← Previous"
        nextLabel="Continue →"
        finishLabel="Create Tenant"
        onFinish={finish}
        canContinue={d.tName.trim() !== ''}
        headingLevel={2}
      >
        {body}
      </WizardCard>
    </div>
  );
}
