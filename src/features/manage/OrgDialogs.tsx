import { useState } from 'react';
import { Button, DataTable, FormDialog, Input, useToast } from '@brewflocktechnologies-ui/react-components';
import { IconTrash } from '../../icons.tsx';
import type { Org } from '../../mock/store.ts';
import { addOrgs, saveOrg, slug, type OrgDraft } from './actions.ts';
import { TwoLine } from './RowActions.tsx';

const empty: OrgDraft = { name: '', key: '', comments: '' };

/** "+ Add Organization": fill a row, add it to the list, save them all. */
export function AddOrgDialog({
  tenantId,
  tenantName,
  region,
  onClose,
}: Readonly<{ tenantId: string; tenantName: string; region: string; onClose: () => void }>) {
  const toast = useToast();
  const [list, setList] = useState<OrgDraft[]>([]);
  const [form, setForm] = useState<OrgDraft>(empty);
  const set = (field: keyof OrgDraft) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [field]: event.target.value }));
  const fromForm = (): OrgDraft => ({
    name: form.name.trim(),
    key: form.key.trim() || slug(form.name),
    comments: form.comments.trim(),
  });

  const push = () => {
    if (!form.name.trim()) {
      toast.show({ title: 'Enter Organization Name first', tone: 'warning' });
      return;
    }
    setList((prev) => [...prev, fromForm()]);
    setForm(empty);
  };

  const save = () => {
    const all = form.name.trim() ? [...list, fromForm()] : list;
    if (!all.length) {
      toast.show({ title: 'Enter Organization Name', tone: 'warning' });
      return false;
    }
    addOrgs(tenantId, region, all);
    toast.show({
      title: `${all.length} organization${all.length > 1 ? 's' : ''} added`,
      tone: 'success',
    });
    onClose();
    return true;
  };

  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      size="wide"
      eyebrow="ORGANIZATION"
      title={`Add Organization — ${tenantName}`}
      submitLabel={`Save Organization${list.length > 1 ? 's' : ''}`}
      cancelLabel="Cancel"
      noValidate
      onSubmit={save}
    >
      <div className="flex flex-col gap-m">
        <div className="flex justify-end">
          <Button variant="primary" size="small" onClick={push}>
            + Add Organization
          </Button>
        </div>
        <div className="grid grid-cols-1 gap-m md:grid-cols-3">
          <Input
            label="Organization Name *"
            placeholder="e.g. Tesla Japan"
            value={form.name}
            onChange={set('name')}
          />
          <Input label="Identifier *" placeholder="e.g. tesla-japan" value={form.key} onChange={set('key')} />
          <Input
            label="Comments"
            placeholder="Optional notes"
            value={form.comments}
            onChange={set('comments')}
          />
        </div>
        {list.length ? (
          <DataTable
            caption="Organizations to add"
            hideCaption
            rows={list}
            getRowId={(row) => row.key}
            columns={[
              { id: 'name', header: 'ORGANIZATION', cell: (row) => <TwoLine main={row.name} /> },
              { id: 'key', header: 'IDENTIFIER', accessor: 'key' },
              { id: 'comments', header: 'COMMENTS', cell: (row) => row.comments || '—' },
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
                    onClick={() => setList((prev) => prev.filter((o) => o !== row))}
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

/** Edit an organization's name and region. */
export function EditOrgDialog({ org, onClose }: Readonly<{ org: Org; onClose: () => void }>) {
  const toast = useToast();
  const [name, setName] = useState(org.name);
  const [region, setRegion] = useState(org.region);
  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      eyebrow="ORGANIZATION"
      title={`Edit Organization — ${org.name}`}
      submitLabel="Save Organization"
      cancelLabel="Cancel"
      noValidate
      onSubmit={() => {
        saveOrg(org.id, name, region);
        toast.show({ title: 'Organization saved ✓', tone: 'success' });
        onClose();
      }}
    >
      <div className="grid grid-cols-1 gap-m md:grid-cols-2">
        <Input label="Organization Name" value={name} onChange={(e) => setName(e.target.value)} />
        <Input label="Region" value={region} onChange={(e) => setRegion(e.target.value)} />
      </div>
    </FormDialog>
  );
}
