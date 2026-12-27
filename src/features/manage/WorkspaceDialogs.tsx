import { useState } from 'react';
import {
  Button,
  DataTable,
  FormDialog,
  Input,
  Select,
  useToast,
} from '@brewflocktechnologies-ui/react-components';
import { IconTrash } from '../../icons.tsx';
import type { Org, Workspace } from '../../mock/store.ts';
import { addWorkspaces, saveWorkspace, type WorkspaceDraft } from './actions.ts';
import { pickTimezone, tzListForRegion } from './timezones.ts';
import { TwoLine } from './RowActions.tsx';

const DEFAULT_HOURS = '09:00–18:00 IST';
const tzOptions = (region: string | undefined) =>
  tzListForRegion(region).map((zone) => ({ value: zone, label: zone }));

interface WorkspaceFieldsProps {
  orgs: readonly Org[];
  value: WorkspaceDraft;
  onChange: (value: WorkspaceDraft) => void;
  /** The edit form shows the region next to the organization name and spans it over the grid. */
  withRegion?: boolean;
}

function WorkspaceFields({ orgs, value, onChange, withRegion }: Readonly<WorkspaceFieldsProps>) {
  const org = orgs.find((o) => o.id === value.orgId);
  return (
    <div className="grid grid-cols-1 gap-m md:grid-cols-2">
      <Select
        className={withRegion ? 'md:col-span-2' : undefined}
        label="Organization *"
        value={value.orgId}
        options={orgs.map((o) => ({ value: o.id, label: withRegion ? `${o.name} (${o.region})` : o.name }))}
        onValueChange={(orgId) => {
          if (!orgId) return;
          onChange({
            ...value,
            orgId,
            tz: tzListForRegion(orgs.find((o) => o.id === orgId)?.region)[0] ?? 'UTC',
          });
        }}
      />
      <Input
        label="Workspace Name *"
        placeholder="e.g. Hyderabad"
        value={value.name}
        onChange={(e) => onChange({ ...value, name: e.target.value })}
      />
      <Input label="City" value={value.city} onChange={(e) => onChange({ ...value, city: e.target.value })} />
      <Select
        label="Timezone"
        value={pickTimezone(org?.region, value.tz)}
        options={tzOptions(org?.region)}
        onValueChange={(tz) => tz && onChange({ ...value, tz })}
      />
      <Input
        className="md:col-span-2"
        label="Support hours"
        value={value.hours}
        onChange={(e) => onChange({ ...value, hours: e.target.value })}
      />
    </div>
  );
}

/** "+ Add Workspace": fill a row, add it to the list, save them all. */
export function AddWorkspaceDialog({
  tenantName,
  orgs,
  defaultOrgId,
  onClose,
}: Readonly<{ tenantName: string; orgs: readonly Org[]; defaultOrgId: string; onClose: () => void }>) {
  const toast = useToast();
  const first = orgs.find((o) => o.id === defaultOrgId) ?? orgs[0];
  const fresh = (orgId: string): WorkspaceDraft => ({
    orgId,
    name: '',
    city: 'Hyderabad',
    tz: tzListForRegion(orgs.find((o) => o.id === orgId)?.region)[0] ?? 'UTC',
    hours: DEFAULT_HOURS,
  });
  const [list, setList] = useState<WorkspaceDraft[]>([]);
  const [form, setForm] = useState<WorkspaceDraft>(() => fresh(first?.id ?? ''));
  const orgName = (id: string) => orgs.find((o) => o.id === id)?.name ?? '';
  const trimmed = (): WorkspaceDraft => ({
    ...form,
    name: form.name.trim(),
    city: form.city.trim(),
    hours: form.hours.trim(),
  });

  const push = () => {
    if (!form.name.trim()) {
      toast.show({ title: 'Enter Workspace Name first', tone: 'warning' });
      return;
    }
    setList((prev) => [...prev, trimmed()]);
    setForm(fresh(form.orgId));
  };

  const save = () => {
    const all = form.name.trim() ? [...list, trimmed()] : list;
    if (!all.length) {
      toast.show({ title: 'Enter Workspace Name', tone: 'warning' });
      return false;
    }
    addWorkspaces(all);
    toast.show({ title: `${all.length} workspace${all.length > 1 ? 's' : ''} added`, tone: 'success' });
    onClose();
    return true;
  };

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      size="wide"
      eyebrow="WORKSPACE"
      title={`Add Workspace — ${tenantName}`}
      submitLabel={`Save Workspace${list.length > 1 ? 's' : ''}`}
      cancelLabel="Cancel"
      noValidate
      onSubmit={save}
    >
      <div className="flex flex-col gap-m">
        <div className="flex justify-end">
          <Button variant="primary" size="small" onClick={push}>
            + Add Workspace
          </Button>
        </div>
        <WorkspaceFields orgs={orgs} value={form} onChange={setForm} />
        {list.length ? (
          <DataTable
            caption="Workspaces to add"
            hideCaption
            rows={list}
            getRowId={(row) => `${row.orgId}/${row.name}`}
            columns={[
              {
                id: 'name',
                header: 'WORKSPACE',
                cell: (row) => <TwoLine main={row.name} sub={row.city || '—'} />,
              },
              { id: 'org', header: 'ORGANIZATION', cell: (row) => orgName(row.orgId) },
              {
                id: 'tz',
                header: 'TIMEZONE & HOURS',
                cell: (row) => <TwoLine main={row.tz} sub={row.hours} />,
              },
              {
                id: 'action',
                header: 'ACTION',
                align: 'end',
                cell: (row) => (
                  <Button
                    variant="danger"
                    size="small"
                    aria-label={`Remove ${row.name}`}
                    icon={<IconTrash />}
                    onClick={() => setList((prev) => prev.filter((w) => w !== row))}
                  />
                ),
              },
            ]}
          />
        ) : null}
      </div>
    </FormDialog>
  );
}

/** Edit a workspace: organization, name, city, timezone and support hours. */
export function EditWorkspaceDialog({
  workspace,
  orgs,
  onClose,
}: Readonly<{ workspace: Workspace; orgs: readonly Org[]; onClose: () => void }>) {
  const toast = useToast();
  const [form, setForm] = useState<WorkspaceDraft>({
    orgId: workspace.orgId,
    name: workspace.name,
    city: workspace.city,
    tz: pickTimezone(orgs.find((o) => o.id === workspace.orgId)?.region, workspace.tz),
    hours: workspace.hours || DEFAULT_HOURS,
  });
  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      eyebrow="WORKSPACE"
      title={`Edit Workspace — ${workspace.name}`}
      submitLabel="Save Workspace"
      cancelLabel="Cancel"
      noValidate
      onSubmit={() => {
        saveWorkspace(workspace.id, form);
        toast.show({ title: 'Workspace saved ✓', tone: 'success' });
        onClose();
      }}
    >
      <WorkspaceFields orgs={orgs} value={form} onChange={setForm} withRegion />
    </FormDialog>
  );
}
