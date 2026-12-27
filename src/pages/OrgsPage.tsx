import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Badge, DataTable, PageHeader, useToast } from '@brewflocktechnologies-ui/react-components';
import { ConfirmAction, type Confirmation } from '../features/manage/ConfirmAction.tsx';
import { AddOrgDialog, EditOrgDialog } from '../features/manage/OrgDialogs.tsx';
import { ArchivedActions, RowActions, TwoLine } from '../features/manage/RowActions.tsx';
import { ListToolbar, type ListView } from '../features/manage/ListToolbar.tsx';
import { archiveOrg } from '../features/manage/actions.ts';
import { formatPageOf, formatTotal, pageOf, paginationLabels, PAGE_SIZE } from '../features/manage/paging.ts';
import { deleteArchived, restoreArchived } from '../features/archive/restore.ts';
import { selectedTenant, useStore, type Org } from '../mock/store.ts';

export function OrgsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const tenant = useStore(selectedTenant);
  const orgs = useStore((s) => s.orgs);
  const workspaces = useStore((s) => s.workspaces);
  const archived = useStore((s) => s.archived);
  const [search, setSearch] = useState('');
  const [view, setView] = useState<ListView>('active');
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Org | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  const tenantId = tenant?.id ?? '';
  const all = useMemo(() => orgs.filter((o) => o.tenantId === tenantId), [orgs, tenantId]);
  const archList = useMemo(
    () => archived.filter((a) => a.kind === 'org' && (a.item as Org).tenantId === tenantId),
    [archived, tenantId],
  );
  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter(
      (o) =>
        !q ||
        o.name.toLowerCase().includes(q) ||
        o.region.toLowerCase().includes(q) ||
        o.id.toLowerCase().includes(q),
    );
  }, [all, search]);
  const paged = pageOf(list, page);
  if (!tenant) return <PageHeader title="Organizations" />;

  const archive = (org: Org) =>
    setConfirmation({
      title: 'Archive Organization?',
      scope: `Tenant: ${tenant.name} · Organization: ${org.name}`,
      message: 'This organization will move to Archived. Workspaces under it can be restored anytime.',
      confirmLabel: 'Archive Organization',
      onConfirm: () => {
        archiveOrg(org.id, tenant.name);
        toast.show({ title: `${org.name} moved to Archived`, tone: 'success' });
      },
    });

  const deleteForever = (id: string, name: string) =>
    setConfirmation({
      title: 'Delete Permanently?',
      scope: `Organization: ${name}`,
      message: 'This action cannot be undone. The archived record will be permanently removed.',
      confirmLabel: 'Delete Permanently',
      onConfirm: () => {
        deleteArchived(id);
        toast.show({ title: `${name} permanently deleted`, tone: 'success' });
      },
    });

  return (
    <div className="flex flex-col gap-l">
      <PageHeader
        title={`Organizations — ${tenant.name}`}
        actions={
          <ListToolbar
            noun="organization"
            search={search}
            onSearch={(value) => {
              setSearch(value);
              setPage(1);
            }}
            view={view}
            onView={setView}
            activeCount={all.length}
            archivedCount={archList.length}
            addLabel="Add Organization"
            onAdd={() => setAdding(true)}
          />
        }
      />
      {view === 'archived' ? (
        <DataTable
          caption="Archived organizations"
          hideCaption
          rows={archList}
          getRowId={(row) => row.id}
          emptyState={{ title: `No archived organizations for ${tenant.name}.` }}
          columns={[
            {
              id: 'name',
              header: 'ARCHIVED ORGANIZATION',
              cell: (row) => <TwoLine main={row.label} sub={(row.item as Org).id} />,
            },
            { id: 'region', header: 'REGION', cell: (row) => (row.item as Org).region },
            { id: 'at', header: 'ARCHIVED AT', accessor: 'archivedAt' },
            {
              id: 'actions',
              header: 'ACTIONS',
              align: 'end',
              cell: (row) => (
                <ArchivedActions
                  noun="organization"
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
          caption="Organizations"
          hideCaption
          rows={paged.rows}
          getRowId={(row) => row.id}
          onRowClick={(row) => void navigate(`/workspaces?org=${row.id}`)}
          emptyState={{ title: 'No matching organizations.' }}
          pagination={{
            page: paged.page,
            pageSize: PAGE_SIZE,
            total: list.length,
            onPageChange: setPage,
            labels: paginationLabels('Organization'),
            formatRange: formatTotal,
            formatPage: formatPageOf,
          }}
          columns={[
            {
              id: 'name',
              header: 'ORGANIZATION',
              primary: true,
              cell: (row) => <TwoLine main={row.name} sub={row.id} />,
            },
            { id: 'region', header: 'REGION', accessor: 'region' },
            {
              id: 'workspaces',
              header: 'WORKSPACES',
              cell: (row) => (
                <Badge tone="neutral">{workspaces.filter((w) => w.orgId === row.id).length}</Badge>
              ),
            },
            {
              id: 'actions',
              header: 'ACTIONS',
              align: 'end',
              cell: (row) => (
                <RowActions
                  noun="organization"
                  onEdit={() => setEditing(row)}
                  onArchive={() => archive(row)}
                />
              ),
            },
          ]}
        />
      )}
      {adding ? (
        <AddOrgDialog
          tenantId={tenant.id}
          tenantName={tenant.name}
          region={tenant.region}
          onClose={() => setAdding(false)}
        />
      ) : null}
      {editing ? <EditOrgDialog org={editing} onClose={() => setEditing(null)} /> : null}
      <ConfirmAction confirmation={confirmation} onClose={() => setConfirmation(null)} />
    </div>
  );
}
