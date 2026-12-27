import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import {
  Button,
  Callout,
  Card,
  Input,
  PageHeader,
  Select,
  useToast,
} from '@brewflocktechnologies-ui/react-components';
import { saveUser } from '../features/manage/actions.ts';
import { selectedTenant, useStore, type User } from '../mock/store.ts';

const ROLES = ['Tenant Owner', 'Org Admin', 'Workspace Admin', 'Support Agent', 'Viewer'];

export function AddUserPage() {
  const [params] = useSearchParams();
  const editId = params.get('edit') ?? '';
  const users = useStore((s) => s.users);
  const editing = users.find((u) => u.id === editId);
  // The form starts from the user being edited, so it is built once that user is known.
  return <UserForm key={editing?.id ?? 'new'} editing={editing} />;
}

function UserForm({ editing }: Readonly<{ editing: User | undefined }>) {
  const navigate = useNavigate();
  const toast = useToast();
  const tenant = useStore(selectedTenant);
  const orgs = useStore((s) => s.orgs);
  const workspaces = useStore((s) => s.workspaces);
  const tOrgs = useMemo(() => orgs.filter((o) => o.tenantId === tenant?.id), [orgs, tenant?.id]);

  // The scope text of an existing user names a workspace or an organization: find which.
  const matchedWs = editing
    ? workspaces.find((w) => w.name === editing.scope && tOrgs.some((o) => o.id === w.orgId))
    : undefined;
  const matchedOrg = editing
    ? (tOrgs.find((o) => o.name === editing.scope) ?? tOrgs.find((o) => o.id === matchedWs?.orgId))
    : undefined;
  const defOrg = matchedOrg ?? tOrgs[0];
  const defWs = matchedWs ?? workspaces.find((w) => w.orgId === defOrg?.id);

  const [name, setName] = useState(editing?.name ?? '');
  const [email, setEmail] = useState(editing?.email ?? '');
  const [role, setRole] = useState(editing?.role ?? 'Support Agent');
  const [orgId, setOrgId] = useState(defOrg?.id ?? '');
  const [wsId, setWsId] = useState(defWs?.id ?? '');
  const [submitted, setSubmitted] = useState(false);

  if (!tenant) return <PageHeader title="Add User" />;
  const orgWorkspaces = workspaces.filter((w) => w.orgId === orgId);
  const orgOptions = tOrgs.map((o) => ({ value: o.id, label: o.name }));

  const onOrgChange = (next: string) => {
    setOrgId(next);
    setWsId(workspaces.find((w) => w.orgId === next)?.id ?? '');
  };

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!name.trim() || !email.trim()) {
      toast.show({ title: 'Name and email required', tone: 'warning' });
      return;
    }
    let scope = 'All Orgs';
    if (role === 'Org Admin') {
      scope = tOrgs.find((o) => o.id === orgId)?.name ?? 'All Orgs';
    } else if (role !== 'Tenant Owner') {
      scope =
        workspaces.find((w) => w.id === wsId)?.name ?? tOrgs.find((o) => o.id === orgId)?.name ?? 'All Orgs';
    }
    saveUser(editing?.id ?? null, tenant.id, { name: name.trim(), email: email.trim(), role, scope });
    toast.show({ title: editing ? 'User updated ✓' : 'User added ✓', tone: 'success' });
    void navigate('/users');
  };

  return (
    <div className="flex flex-col gap-l">
      <PageHeader
        eyebrow="PEOPLE & ACCESS"
        title={editing ? `Edit User — ${editing.name}` : `Add User to ${tenant.name}`}
        description={`Assign role and access scope within ${tenant.name}.`}
      />
      <Card className="max-w-3xl">
        <form className="flex flex-col gap-l" onSubmit={save} noValidate>
          <div className="grid grid-cols-1 gap-m md:grid-cols-2">
            <Input
              label="Full Name *"
              placeholder="e.g. Daniel Hayes"
              value={name}
              error={submitted && !name.trim() ? 'Full name is required' : undefined}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              label="Email *"
              type="email"
              placeholder="daniel@tesla.com"
              value={email}
              error={submitted && !email.trim() ? 'Email is required' : undefined}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <Select
            label="Role"
            value={role}
            options={ROLES.map((r) => ({ value: r, label: r }))}
            onValueChange={(next) => next && setRole(next)}
          />
          {role === 'Tenant Owner' ? (
            <Callout tone="neutral">
              Full access across all Organizations &amp; Workspaces in <strong>{tenant.name}</strong>.
            </Callout>
          ) : role === 'Org Admin' ? (
            <Select
              label="Organization *"
              value={orgId || null}
              placeholder="No organizations"
              options={orgOptions}
              hint="Includes all Workspaces inside this Organization."
              onValueChange={(next) => next && setOrgId(next)}
            />
          ) : (
            <div className="grid grid-cols-1 gap-m md:grid-cols-2">
              <Select
                label="Organization *"
                value={orgId || null}
                placeholder="No organizations"
                options={orgOptions}
                onValueChange={(next) => next && onOrgChange(next)}
              />
              <Select
                label="Workspace *"
                value={wsId || null}
                placeholder="No workspaces"
                options={orgWorkspaces.map((w) => ({ value: w.id, label: w.name }))}
                onValueChange={(next) => next && setWsId(next)}
              />
            </div>
          )}
          <div className="flex justify-end gap-s">
            <Button variant="ghost" onClick={() => void navigate('/users')}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              {editing ? 'Save Changes' : 'Add User'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
