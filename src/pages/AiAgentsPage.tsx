import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  FormDialog,
  Input,
  PageHeader,
  Progress,
  SearchField,
  SegmentedControl,
  Select,
  useToast,
  type DataTableColumn,
} from '@brewflocktechnologies-ui/react-components';
import {
  HANDLING_MODES,
  MODELS,
  archiveAgent,
  saveAgentEdit,
  tenantWorkspaces,
  toggleAgent,
} from '../features/ai-agents/agents.ts';
import { deleteArchived, restoreArchived } from '../features/archive/restore.ts';
import { IconEdit, IconPlus, IconTrash } from '../icons.tsx';
import { selectedTenant, useStore, type AiAgent, type Archived } from '../mock/store.ts';

const PAGE_SIZES = [10, 25, 50];
const statusTone = (status: string) =>
  status === 'Active' ? 'success' : status === 'Draft' ? 'info' : 'warning';
const withCurrent = (options: string[], current: string) =>
  current && !options.includes(current) ? [current, ...options] : options;

function Sub({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="text-200 text-foreground-3">{children}</div>;
}

function EditAgentDialog({ agent, onClose }: Readonly<{ agent: AiAgent; onClose: () => void }>) {
  const toast = useToast();
  const workspaces = useStore((s) => s.workspaces);
  const orgs = useStore((s) => s.orgs);
  const scopes = useMemo(() => {
    const names = tenantWorkspaces(orgs, workspaces, agent.tenantId).map((w) => w.name);
    return withCurrent(['All Workspaces', ...names], agent.scope);
  }, [orgs, workspaces, agent.tenantId, agent.scope]);
  const handling = HANDLING_MODES.map((m) => m.key);
  const [name, setName] = useState(agent.name);
  const [role, setRole] = useState(agent.role || 'Specialist');
  const [model, setModel] = useState(agent.model);
  const [scope, setScope] = useState(agent.scope);
  const [autonomy, setAutonomy] = useState(
    handling.includes(agent.autonomy) ? agent.autonomy : 'AI + Human Agent',
  );
  const [budget, setBudget] = useState(String(agent.budgetCap || 200));
  const [status, setStatus] = useState<AiAgent['status']>(agent.status);
  const [error, setError] = useState('');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setError('Enter an agent name');
      return;
    }
    saveAgentEdit(agent.id, {
      name: name.trim(),
      role: role.trim() || agent.role,
      model,
      scope,
      autonomy,
      budgetCap: Number(budget) || 200,
      status,
    });
    toast.show({ title: 'AI agent updated', tone: 'success' });
    onClose();
  };

  const options = (values: string[]) => values.map((v) => ({ value: v, label: v }));
  return (
    <FormDialog
      open
      onOpenChange={(open) => !open && onClose()}
      eyebrow="EDIT AI AGENT"
      title={`Edit ${agent.name}`}
      closeLabel="Close"
      submitLabel="Save AI Agent"
      cancelLabel="Cancel"
      onSubmit={submit}
      noValidate
    >
      <div className="grid grid-cols-2 gap-m">
        <Input
          label="Agent Name"
          required
          value={name}
          error={error || undefined}
          onChange={(e) => {
            setName(e.target.value);
            setError('');
          }}
        />
        <Input label="Role" value={role} onChange={(e) => setRole(e.target.value)} />
        <Select
          label="Model"
          value={model}
          onValueChange={(v) => v && setModel(v)}
          options={options(withCurrent(MODELS, agent.model))}
        />
        <Select
          label="Workspace Scope"
          value={scope}
          onValueChange={(v) => v && setScope(v)}
          options={options(scopes)}
        />
        <Select
          label="Handling Mode"
          value={autonomy}
          onValueChange={(v) => v && setAutonomy(v)}
          options={options(handling)}
        />
        <Input
          label="Monthly Budget ($)"
          type="number"
          min={50}
          max={2000}
          step={25}
          value={budget}
          onChange={(e) => setBudget(e.target.value)}
        />
        <Select
          label="Status"
          value={status}
          onValueChange={(v) => v && setStatus(v as AiAgent['status'])}
          options={options(['Active', 'Paused'])}
        />
      </div>
    </FormDialog>
  );
}

export function AiAgentsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const tenant = useStore(selectedTenant);
  const agents = useStore((s) => s.agents);
  const archived = useStore((s) => s.archived);
  const [search, setSearch] = useState('');
  const [view, setView] = useState('active');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [editing, setEditing] = useState<AiAgent | null>(null);
  const [toArchive, setToArchive] = useState<AiAgent | null>(null);
  const [toDelete, setToDelete] = useState<Archived | null>(null);

  const tenantId = tenant?.id;
  const all = useMemo(() => agents.filter((a) => a.tenantId === tenantId), [agents, tenantId]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter(
      (a) =>
        !q || [a.name, a.role, a.model, a.scope].some((field) => (field || '').toLowerCase().includes(q)),
    );
  }, [all, search]);
  const archivedAgents = useMemo(
    () => archived.filter((a) => a.kind === 'agent' && (a.item as AiAgent).tenantId === tenantId),
    [archived, tenantId],
  );
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);

  if (!tenant) return <PageHeader title="AI Agents" />;

  const columns: DataTableColumn<AiAgent>[] = [
    {
      id: 'agent',
      header: 'AGENT',
      cell: (a) => (
        <>
          <strong>{a.name}</strong>
          <Sub>{a.tools.slice(0, 2).join(', ')}</Sub>
        </>
      ),
    },
    {
      id: 'role',
      header: 'ROLE & MODEL',
      cell: (a) => (
        <>
          {a.role || 'Specialist'}
          <Sub>{a.model}</Sub>
        </>
      ),
    },
    {
      id: 'scope',
      header: 'SCOPE & REPORTING',
      cell: (a) => (
        <>
          {a.scope}
          <Sub>Reports to {a.reportsTo || 'Tenant Owner'}</Sub>
        </>
      ),
    },
    {
      id: 'budget',
      header: 'HANDLING & BUDGET',
      cell: (a) => (
        <>
          {a.autonomy || 'AI + Human Agent'}
          <Sub>
            ${a.budgetUsed || 0} / ${a.budgetCap || 200} mo
          </Sub>
          <Progress
            label={`Budget used by ${a.name}`}
            hideLabel
            value={a.budgetUsed || 0}
            max={a.budgetCap || 200}
            tone={(a.budgetUsed || 0) / (a.budgetCap || 200) > 0.8 ? 'warning' : 'brand'}
          />
        </>
      ),
    },
    { id: 'status', header: 'STATUS', cell: (a) => <Badge tone={statusTone(a.status)}>{a.status}</Badge> },
    {
      id: 'actions',
      header: 'ACTIONS',
      cell: (a) => (
        <div className="flex items-center gap-xs">
          <Button
            variant="secondary"
            size="small"
            onClick={() => {
              const next = toggleAgent(a);
              toast.show({ title: `${a.name}: ${next}`, tone: 'success' });
            }}
          >
            {a.status === 'Active' ? 'Pause' : 'Resume'}
          </Button>
          <Button
            variant="ghost"
            size="small"
            aria-label={`Edit AI agent ${a.name}`}
            title="Edit AI agent"
            icon={<IconEdit />}
            onClick={() => setEditing(a)}
          />
          <Button
            variant="ghost"
            size="small"
            aria-label={`Delete AI agent ${a.name}`}
            title="Delete AI agent"
            icon={<IconTrash />}
            onClick={() => setToArchive(a)}
          />
        </div>
      ),
    },
  ];

  const archivedColumns: DataTableColumn<Archived>[] = [
    { id: 'agent', header: 'ARCHIVED AGENT', cell: (d) => <strong>{d.label}</strong> },
    {
      id: 'role',
      header: 'ROLE & MODEL',
      cell: (d) => `${(d.item as AiAgent).role || 'Specialist'} · ${(d.item as AiAgent).model}`,
    },
    { id: 'scope', header: 'SCOPE', cell: (d) => (d.item as AiAgent).scope || 'All Workspaces' },
    { id: 'at', header: 'ARCHIVED AT', accessor: 'archivedAt' },
    {
      id: 'actions',
      header: 'ACTIONS',
      cell: (d) => (
        <div className="flex items-center gap-xs">
          <Button
            variant="secondary"
            size="small"
            onClick={() => {
              restoreArchived(d.id);
              toast.show({ title: `${d.label} restored`, tone: 'success' });
            }}
          >
            Restore
          </Button>
          <Button
            variant="ghost"
            size="small"
            aria-label={`Delete ${d.label} permanently`}
            title="Delete permanently"
            icon={<IconTrash />}
            onClick={() => setToDelete(d)}
          />
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={`AI Agents — ${tenant.name}`}
        actions={
          <div className="flex flex-wrap items-end gap-s">
            <SearchField
              label="Search AI agent"
              hideLabel
              placeholder="Search AI agent..."
              value={search}
              onValueChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              clearLabel="Clear search"
              clearIcon={<span aria-hidden="true">×</span>}
            />
            <SegmentedControl
              label="AI agents view"
              value={view}
              onValueChange={setView}
              items={[
                { value: 'active', label: 'Active', count: all.length },
                { value: 'archived', label: 'Archived', count: archivedAgents.length },
              ]}
            />
            <Button icon={<IconPlus />} onClick={() => void navigate('/ai-agents/new')}>
              Add AI Agent
            </Button>
          </div>
        }
      />
      {view === 'archived' ? (
        <DataTable
          caption="Archived AI agents"
          hideCaption
          columns={archivedColumns}
          rows={archivedAgents}
          getRowId={(d) => d.id}
          emptyState={{ title: `No archived AI agents for ${tenant.name}.` }}
        />
      ) : (
        <DataTable
          caption="AI agents"
          hideCaption
          columns={columns}
          rows={pageRows}
          getRowId={(a) => a.id}
          emptyState={{ title: 'No matching AI agents.' }}
          pagination={{
            page,
            pageSize,
            total: filtered.length,
            onPageChange: setPage,
            onPageSizeChange: (size) => {
              setPageSize(size);
              setPage(1);
            },
            pageSizeOptions: PAGE_SIZES,
            labels: {
              navigation: 'AI agents pages',
              previous: 'Previous',
              next: 'Next',
              pageSize: 'Rows per page',
            },
            formatRange: ({ from, to, total }) => `${from}–${to} of ${total}`,
          }}
        />
      )}
      {editing ? <EditAgentDialog key={editing.id} agent={editing} onClose={() => setEditing(null)} /> : null}
      <ConfirmDialog
        open={toArchive !== null}
        onOpenChange={(open) => !open && setToArchive(null)}
        tone="danger"
        title="Archive AI Agent?"
        eyebrow={`Tenant: ${tenant.name} · Agent: ${toArchive?.name ?? ''}`}
        description="This AI agent will be paused and moved to Archived. You can restore it anytime."
        confirmLabel="Archive AI Agent"
        cancelLabel="Cancel"
        onConfirm={() => {
          if (!toArchive) return;
          archiveAgent(toArchive);
          toast.show({ title: `${toArchive.name} moved to Archived`, tone: 'success' });
          setToArchive(null);
        }}
      />
      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
        tone="danger"
        title="Delete Permanently?"
        eyebrow={`AI Agent: ${toDelete?.label ?? ''}`}
        description="This action cannot be undone. The archived record will be permanently removed."
        confirmLabel="Delete Permanently"
        cancelLabel="Cancel"
        onConfirm={() => {
          if (!toDelete) return;
          deleteArchived(toDelete.id);
          toast.show({ title: `${toDelete.label} permanently deleted`, tone: 'success' });
          setToDelete(null);
        }}
      />
    </>
  );
}
