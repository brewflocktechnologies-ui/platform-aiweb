import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { Badge, DataTable, PageHeader, useToast } from '@brewflocktechnologies-ui/react-components';
import { ConfirmAction, type Confirmation } from '../features/manage/ConfirmAction.tsx';
import { ArchivedActions, RowActions, TwoLine } from '../features/manage/RowActions.tsx';
import { ListToolbar, type ListView } from '../features/manage/ListToolbar.tsx';
import { archiveUser } from '../features/manage/actions.ts';
import { formatPageOf, formatTotal, pageOf, paginationLabels, PAGE_SIZE } from '../features/manage/paging.ts';
import { deleteArchived, restoreArchived } from '../features/archive/restore.ts';
import { selectedTenant, useStore, type User } from '../mock/store.ts';

export function UsersPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const tenant = useStore(selectedTenant);
  const users = useStore((s) => s.users);
  const archived = useStore((s) => s.archived);
  const [search, setSearch] = useState('');
  const [view, setView] = useState<ListView>('active');
  const [page, setPage] = useState(1);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  const tenantId = tenant?.id ?? '';
  const all = useMemo(() => users.filter((u) => u.tenantId === tenantId), [users, tenantId]);
  const archList = useMemo(
    () => archived.filter((a) => a.kind === 'user' && (a.item as User).tenantId === tenantId),
    [archived, tenantId],
  );
  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter(
      (u) =>
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q) ||
        u.scope.toLowerCase().includes(q),
    );
  }, [all, search]);
  const paged = pageOf(list, page);
  if (!tenant) return <PageHeader title="Users" />;

  const archive = (user: User) =>
    setConfirmation({
      title: 'Archive User?',
      scope: `Tenant: ${tenant.name} · User: ${user.name} (${user.role})`,
      message: 'This user will lose access and move to Archived. You can restore them later.',
      confirmLabel: 'Archive User',
      onConfirm: () => {
        archiveUser(user.id, tenant.name);
        toast.show({ title: `${user.name} moved to Archived`, tone: 'success' });
      },
    });

  const deleteForever = (id: string, name: string) =>
    setConfirmation({
      title: 'Delete Permanently?',
      scope: `User: ${name}`,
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
        title={`Users — ${tenant.name}`}
        actions={
          <ListToolbar
            noun="user"
            search={search}
            onSearch={(value) => {
              setSearch(value);
              setPage(1);
            }}
            view={view}
            onView={setView}
            activeCount={all.length}
            archivedCount={archList.length}
            addLabel="Add User"
            onAdd={() => void navigate('/users/new')}
          />
        }
      />
      {view === 'archived' ? (
        <DataTable
          caption="Archived users"
          hideCaption
          rows={archList}
          getRowId={(row) => row.id}
          emptyState={{ title: `No archived users for ${tenant.name}.` }}
          columns={[
            {
              id: 'name',
              header: 'ARCHIVED USER',
              cell: (row) => <TwoLine main={row.label} sub={(row.item as User).email} />,
            },
            { id: 'role', header: 'ROLE', cell: (row) => (row.item as User).role },
            { id: 'scope', header: 'SCOPE', cell: (row) => (row.item as User).scope },
            { id: 'at', header: 'ARCHIVED AT', accessor: 'archivedAt' },
            {
              id: 'actions',
              header: 'ACTIONS',
              align: 'end',
              cell: (row) => (
                <ArchivedActions
                  noun="user"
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
          caption="Users"
          hideCaption
          rows={paged.rows}
          getRowId={(row) => row.id}
          emptyState={{ title: 'No matching users.' }}
          pagination={{
            page: paged.page,
            pageSize: PAGE_SIZE,
            total: list.length,
            onPageChange: setPage,
            labels: paginationLabels('User'),
            formatRange: formatTotal,
            formatPage: formatPageOf,
          }}
          columns={[
            { id: 'name', header: 'USER', cell: (row) => <TwoLine main={row.name} sub={row.email} /> },
            { id: 'role', header: 'ROLE', accessor: 'role' },
            { id: 'scope', header: 'SCOPE', accessor: 'scope' },
            {
              id: 'status',
              header: 'STATUS',
              cell: (row) => (
                <Badge tone={row.status === 'Active' ? 'success' : 'warning'}>{row.status}</Badge>
              ),
            },
            {
              id: 'actions',
              header: 'ACTIONS',
              align: 'end',
              cell: (row) => (
                <RowActions
                  noun="user"
                  onEdit={() => void navigate(`/users/new?edit=${row.id}`)}
                  onArchive={() => archive(row)}
                />
              ),
            },
          ]}
        />
      )}
      <ConfirmAction confirmation={confirmation} onClose={() => setConfirmation(null)} />
    </div>
  );
}
