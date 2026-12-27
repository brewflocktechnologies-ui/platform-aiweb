import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  FilterBar,
  PageHeader,
  SegmentedControl,
  useToast,
  type DataTableColumn,
} from '@brewflocktechnologies-ui/react-components';
import { X } from 'lucide-react';
import { AddChannelDialog } from '../features/channels/AddChannelDialog.tsx';
import { ChannelCell } from '../features/channels/ChannelCell.tsx';
import {
  archiveChannel,
  formatPageOf,
  formatTotal,
  isConnected,
  pageOf,
  PAGE_SIZE,
  pagerLabels,
  pathOf,
  placementOf,
} from '../features/channels/channels.ts';
import { EditChannelDialog } from '../features/channels/EditChannelDialog.tsx';
import { deleteArchived, restoreArchived } from '../features/archive/restore.ts';
import { IconEdit, IconPlus, IconTrash } from '../icons.tsx';
import { getState, selectedTenant, useStore, type Archived, type Channel } from '../mock/store.ts';

const ALL = 'all';

export function TenantChannelsPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tenant = useStore(selectedTenant);
  const orgs = useStore((s) => s.orgs);
  const workspaces = useStore((s) => s.workspaces);
  const channels = useStore((s) => s.channels);
  const archived = useStore((s) => s.archived);

  const [search, setSearch] = useState('');
  const [view, setView] = useState<'active' | 'archived'>('active');
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Channel | null>(null);
  const [archiving, setArchiving] = useState<Channel | null>(null);
  const [deleting, setDeleting] = useState<Archived | null>(null);

  const tenantOrgs = useMemo(() => orgs.filter((o) => o.tenantId === tenant?.id), [orgs, tenant]);
  const tenantWs = useMemo(
    () => workspaces.filter((w) => tenantOrgs.some((o) => o.id === w.orgId)),
    [workspaces, tenantOrgs],
  );
  const orgId = tenantOrgs.some((o) => o.id === params.get('org')) ? (params.get('org') ?? '') : '';
  const orgWs = useMemo(
    () => (orgId ? tenantWs.filter((w) => w.orgId === orgId) : tenantWs),
    [tenantWs, orgId],
  );
  const wsId = orgWs.some((w) => w.id === params.get('ws')) ? (params.get('ws') ?? '') : '';
  const selectedWs = orgWs.find((w) => w.id === wsId);

  const scoped = useMemo(
    () => channels.filter((c) => (wsId ? c.wsId === wsId : orgWs.some((w) => w.id === c.wsId))),
    [channels, orgWs, wsId],
  );
  const q = search.trim().toLowerCase();
  const list = useMemo(
    () =>
      scoped.filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.type.toLowerCase().includes(q) ||
          c.endpoint.toLowerCase().includes(q),
      ),
    [scoped, q],
  );
  const archivedList = useMemo(
    () =>
      archived.filter((a) => a.kind === 'channel' && tenantWs.some((w) => w.id === (a.item as Channel).wsId)),
    [archived, tenantWs],
  );

  if (!tenant) return <PageHeader title="Channels" />;

  const setScope = (nextOrg: string, nextWs: string) => {
    const next = new URLSearchParams();
    if (nextOrg) next.set('org', nextOrg);
    if (nextWs) next.set('ws', nextWs);
    setParams(next, { replace: true });
    setPage(1);
  };

  const activeCols: DataTableColumn<Channel>[] = [
    { id: 'channel', header: 'CHANNEL', cell: (c) => <ChannelCell channel={c} /> },
    { id: 'type', header: 'TYPE', accessor: 'type' },
    {
      id: 'workspace',
      header: 'WORKSPACE',
      cell: (c) => {
        const { org, workspace } = placementOf(getState(), c.wsId);
        return `${org?.name ?? ''} › ${workspace?.name ?? ''}`;
      },
    },
    {
      id: 'status',
      header: 'STATUS',
      cell: (c) => <Badge tone={isConnected(c) ? 'success' : 'warning'}>{c.status}</Badge>,
    },
    {
      id: 'actions',
      header: 'ACTIONS',
      cell: (c) => (
        <div className="flex items-center gap-xs">
          <Button
            variant="ghost"
            aria-label={`Edit channel ${c.name}`}
            title="Edit channel"
            icon={<IconEdit />}
            onClick={() => setEditing(c)}
          />
          <Button
            variant="ghost"
            aria-label={`Delete channel ${c.name}`}
            title="Delete channel"
            icon={<IconTrash />}
            onClick={() => setArchiving(c)}
          />
        </div>
      ),
    },
  ];

  const archivedCols: DataTableColumn<Archived>[] = [
    {
      id: 'channel',
      header: 'ARCHIVED CHANNEL',
      cell: (a) => <ChannelCell channel={a.item as Channel} />,
    },
    { id: 'type', header: 'TYPE', cell: (a) => (a.item as Channel).type },
    { id: 'path', header: 'ORIGINAL PATH', accessor: 'detail' },
    { id: 'at', header: 'ARCHIVED AT', accessor: 'archivedAt' },
    {
      id: 'actions',
      header: 'ACTIONS',
      cell: (a) => (
        <div className="flex items-center gap-s">
          <Button
            size="small"
            onClick={() => {
              restoreArchived(a.id);
              toast.show({ title: `Restored ${a.label}`, tone: 'success' });
            }}
          >
            Restore
          </Button>
          <Button
            variant="ghost"
            aria-label={`Delete permanently ${a.label}`}
            title="Delete permanently"
            icon={<IconTrash />}
            onClick={() => setDeleting(a)}
          />
        </div>
      ),
    },
  ];

  const shownActive = pageOf(list, page);
  const shownArchived = pageOf(archivedList, page);
  const pagination = (shown: { page: number }, total: number) => ({
    page: shown.page,
    pageSize: PAGE_SIZE,
    total,
    onPageChange: setPage,
    labels: pagerLabels,
    formatRange: formatTotal,
    formatPage: formatPageOf,
  });
  const heading = `Channels — ${selectedWs ? selectedWs.name : tenant.name}`;
  const wizardQuery = new URLSearchParams({ tenant: tenant.id });
  if (orgId) wizardQuery.set('org', orgId);
  if (wsId) wizardQuery.set('ws', wsId);

  return (
    <div className="flex flex-col gap-l">
      <PageHeader
        title={heading}
        actions={
          <div className="flex flex-wrap items-center gap-s">
            <FilterBar
              label="Filter channels"
              search={{
                label: 'Search channel',
                hideLabel: true,
                placeholder: 'Search channel...',
                value: search,
                onValueChange: (value) => {
                  setSearch(value);
                  setPage(1);
                },
                clearLabel: 'Clear search',
                clearIcon: <X aria-hidden="true" size={14} />,
              }}
              filters={[
                {
                  id: 'org',
                  label: 'Organization',
                  value: orgId || ALL,
                  onValueChange: (value) => setScope(value === ALL ? '' : value, ''),
                  options: [
                    { value: ALL, label: 'All Organizations' },
                    ...tenantOrgs.map((o) => ({ value: o.id, label: o.name })),
                  ],
                },
                {
                  id: 'ws',
                  label: 'Workspace',
                  value: wsId || ALL,
                  onValueChange: (value) => setScope(orgId, value === ALL ? '' : value),
                  options: [
                    { value: ALL, label: 'All Workspaces' },
                    ...orgWs.map((w) => ({ value: w.id, label: w.name })),
                  ],
                },
              ]}
            />
            <SegmentedControl
              label="Channel view"
              value={view}
              onValueChange={(value) => {
                setView(value === 'archived' ? 'archived' : 'active');
                setPage(1);
              }}
              items={[
                { value: 'active', label: 'Active', count: scoped.length },
                { value: 'archived', label: 'Archived', count: archivedList.length },
              ]}
            />
            <Button onClick={() => navigate(`/channels/new?${wizardQuery.toString()}`)}>
              Connect Channel
            </Button>
            <Button
              variant="primary"
              icon={<IconPlus />}
              onClick={() => {
                if (!tenantWs.length) {
                  toast.show({ title: 'Create a Workspace first', tone: 'warning' });
                  return;
                }
                setAdding(true);
              }}
            >
              Add Channel
            </Button>
          </div>
        }
      />

      {view === 'archived' ? (
        <DataTable
          caption="Archived channels"
          hideCaption
          columns={archivedCols}
          rows={shownArchived.rows}
          getRowId={(a) => a.id}
          emptyState={{ title: `No archived channels for ${tenant.name}.` }}
          pagination={pagination(shownArchived, archivedList.length)}
        />
      ) : (
        <DataTable
          caption="Channels"
          hideCaption
          columns={activeCols}
          rows={shownActive.rows}
          getRowId={(c) => c.id}
          emptyState={{ title: 'No matching channels.' }}
          pagination={pagination(shownActive, list.length)}
        />
      )}

      {adding ? (
        <AddChannelDialog
          tenantName={tenant.name}
          workspaces={orgWs.length ? orgWs : tenantWs}
          defaultWsId={wsId || tenantWs[0]?.id || ''}
          onClose={() => setAdding(false)}
        />
      ) : null}
      {editing ? <EditChannelDialog channel={editing} onClose={() => setEditing(null)} /> : null}
      {archiving ? (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) setArchiving(null);
          }}
          tone="danger"
          eyebrow="CONFIRM ACTION"
          title="Archive Channel?"
          description="This channel will move to Archived and can be restored anytime."
          confirmLabel="Archive Channel"
          cancelLabel="Cancel"
          onConfirm={() => {
            archiveChannel(archiving.id);
            toast.show({ title: `${archiving.name} moved to Archived`, tone: 'success' });
          }}
        >
          {`${pathOf(placementOf(getState(), archiving.wsId))} · Channel: ${archiving.name}`}
        </ConfirmDialog>
      ) : null}
      {deleting ? (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) setDeleting(null);
          }}
          tone="danger"
          eyebrow="CONFIRM ACTION"
          title="Delete Permanently?"
          description="This action cannot be undone. The archived record will be permanently removed."
          confirmLabel="Delete Permanently"
          cancelLabel="Cancel"
          onConfirm={() => {
            deleteArchived(deleting.id);
            toast.show({ title: `${deleting.label} permanently deleted`, tone: 'success' });
          }}
        >
          {`Channel: ${deleting.label}`}
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
