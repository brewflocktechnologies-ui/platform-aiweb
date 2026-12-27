import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Badge, DataTable, PageHeader, Select, useToast } from '@brewflocktechnologies-ui/react-components';
import { ConfirmAction, type Confirmation } from '../features/manage/ConfirmAction.tsx';
import { AddWorkspaceDialog, EditWorkspaceDialog } from '../features/manage/WorkspaceDialogs.tsx';
import { ArchivedActions, RowActions, TwoLine } from '../features/manage/RowActions.tsx';
import { ListToolbar, type ListView } from '../features/manage/ListToolbar.tsx';
import { archiveWorkspace } from '../features/manage/actions.ts';
import { formatPageOf, formatTotal, pageOf, paginationLabels, PAGE_SIZE } from '../features/manage/paging.ts';
import { deleteArchived, restoreArchived } from '../features/archive/restore.ts';
import { selectedTenant, useStore, type Workspace } from '../mock/store.ts';

const ALL = 'all';

export function WorkspacesPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tenant = useStore(selectedTenant);
  const orgs = useStore((s) => s.orgs);
  const workspaces = useStore((s) => s.workspaces);
  const channels = useStore((s) => s.channels);
  const archived = useStore((s) => s.archived);
  const [search, setSearch] = useState('');
  const [view, setView] = useState<ListView>('active');
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Workspace | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  const tenantId = tenant?.id ?? '';
  const tOrgs = useMemo(() => orgs.filter((o) => o.tenantId === tenantId), [orgs, tenantId]);
  const requestedOrg = params.get('org') ?? '';
  const selOrgId = tOrgs.some((o) => o.id === requestedOrg) ? requestedOrg : '';
  const selOrg = tOrgs.find((o) => o.id === selOrgId);

  const scoped = useMemo(
    () => workspaces.filter((w) => (selOrgId ? w.orgId === selOrgId : tOrgs.some((o) => o.id === w.orgId))),
    [workspaces, tOrgs, selOrgId],
  );
  const archList = useMemo(
    () =>
      archived.filter(
        (a) => a.kind === 'workspace' && tOrgs.some((o) => o.id === (a.item as Workspace).orgId),
      ),
    [archived, tOrgs],
  );
  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scoped.filter(
      (w) =>
        !q ||
        w.name.toLowerCase().includes(q) ||
        w.city.toLowerCase().includes(q) ||
        w.tz.toLowerCase().includes(q),
    );
  }, [scoped, search]);
  const paged = pageOf(list, page);
  if (!tenant) return <PageHeader title="Workspaces" />;

  const orgName = (id: string) => tOrgs.find((o) => o.id === id)?.name ?? '';

  const archive = (ws: Workspace) =>
    setConfirmation({
      title: 'Archive Workspace?',
      scope: `Tenant: ${tenant.name} · Workspace: ${ws.name}`,
      message: 'This workspace will move to Archived and can be restored anytime.',
      confirmLabel: 'Archive Workspace',
      onConfirm: () => {
        archiveWorkspace(ws.id, orgName(ws.orgId));
        toast.show({ title: `${ws.name} moved to Archived`, tone: 'success' });
      },
    });

  const deleteForever = (id: string, name: string) =>
    setConfirmation({
      title: 'Delete Permanently?',
      scope: `Workspace: ${name}`,
      message: 'This action cannot be undone. The archived record will be permanently removed.',
      confirmLabel: 'Delete Permanently',
      onConfirm: () => {
        deleteArchived(id);
        toast.show({ title: `${name} permanently deleted`, tone: 'success' });
      },
    });

  const startAdd = () => {
    if (!tOrgs.length) {
      toast.show({ title: 'Create an Organization first', tone: 'warning' });
      return;
    }
    setAdding(true);
  };

  return (
    <div className="flex flex-col gap-l">
      <PageHeader
        title={`Workspaces — ${selOrg ? selOrg.name : tenant.name}`}
        actions={
          <ListToolbar
            noun="workspace"
            search={search}
            onSearch={(value) => {
              setSearch(value);
              setPage(1);
            }}
            view={view}
            onView={setView}
            activeCount={scoped.length}
            archivedCount={archList.length}
            addLabel="Add Workspace"
            onAdd={startAdd}
          >
            <Select
              className="w-44"
              label="Organization"
              hideLabel
              value={selOrgId || ALL}
              options={[
                { value: ALL, label: 'All Organizations' },
                ...tOrgs.map((o) => ({ value: o.id, label: o.name })),
              ]}
              onValueChange={(value) => {
                setParams(value && value !== ALL ? { org: value } : {});
                setPage(1);
              }}
            />
          </ListToolbar>
        }
      />
      {view === 'archived' ? (
        <DataTable
          caption="Archived workspaces"
          hideCaption
          rows={archList}
          getRowId={(row) => row.id}
          emptyState={{ title: `No archived workspaces for ${tenant.name}.` }}
          columns={[
            {
              id: 'name',
              header: 'ARCHIVED WORKSPACE',
              cell: (row) => <TwoLine main={row.label} sub={(row.item as Workspace).city} />,
            },
            { id: 'org', header: 'ORGANIZATION', cell: (row) => orgName((row.item as Workspace).orgId) },
            { id: 'tz', header: 'TIMEZONE', cell: (row) => (row.item as Workspace).tz },
            { id: 'at', header: 'ARCHIVED AT', accessor: 'archivedAt' },
            {
              id: 'actions',
              header: 'ACTIONS',
              align: 'end',
              cell: (row) => (
                <ArchivedActions
                  noun="workspace"
                  onRestore={() => {
                    restoreArchived(row.id);
                    toast.show({ title: `Restored ${row.label}`, tone: 'success' });
                  }}
                  onDelete={() => deleteForever(row.id, row.label)}
                />
              ),
            },
          ]}
        />
      ) : (
        <DataTable
          caption="Workspaces"
          hideCaption
          rows={paged.rows}
          getRowId={(row) => row.id}
          onRowClick={(row) => void navigate(`/tenant-channels?org=${row.orgId}&ws=${row.id}`)}
          emptyState={{ title: 'No matching workspaces.' }}
          pagination={{
            page: paged.page,
            pageSize: PAGE_SIZE,
            total: list.length,
            onPageChange: setPage,
            labels: paginationLabels('Workspace'),
            formatRange: formatTotal,
            formatPage: formatPageOf,
          }}
          columns={[
            {
              id: 'name',
              header: 'WORKSPACE',
              primary: true,
              cell: (row) => <TwoLine main={row.name} sub={row.city} />,
            },
            { id: 'org', header: 'ORGANIZATION', cell: (row) => orgName(row.orgId) },
            {
              id: 'tz',
              header: 'TIMEZONE & HOURS',
              cell: (row) => <TwoLine main={row.tz} sub={row.hours || '09:00–18:00'} />,
            },
            {
              id: 'channels',
              header: 'CHANNELS',
              cell: (row) => <Badge tone="neutral">{channels.filter((c) => c.wsId === row.id).length}</Badge>,
            },
            {
              id: 'actions',
              header: 'ACTIONS',
              align: 'end',
              cell: (row) => (
                <RowActions noun="workspace" onEdit={() => setEditing(row)} onArchive={() => archive(row)} />
              ),
            },
          ]}
        />
      )}
      {adding ? (
        <AddWorkspaceDialog
          tenantName={tenant.name}
          orgs={tOrgs}
          defaultOrgId={selOrgId}
          onClose={() => setAdding(false)}
        />
      ) : null}
      {editing ? (
        <EditWorkspaceDialog workspace={editing} orgs={tOrgs} onClose={() => setEditing(null)} />
      ) : null}
      <ConfirmAction confirmation={confirmation} onClose={() => setConfirmation(null)} />
    </div>
  );
}
