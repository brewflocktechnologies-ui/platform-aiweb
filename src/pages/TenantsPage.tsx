import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  FilterBar,
  FormDialog,
  Input,
  MenuButton,
  PageHeader,
  Select,
  useToast,
  type BadgeTone,
  type DataTableColumn,
} from '@brewflocktechnologies-ui/react-components';
import {
  saveTenant,
  archiveTenant,
  asStatus,
  statusFilters,
  statusOptions,
  toggleTenantActive,
} from '../features/tenants/tenants.ts';
import { IconEdit, IconPlus, IconTrash } from '../icons.tsx';
import { useStore, type Tenant } from '../mock/store.ts';
import { useFitPageSize } from '../shell/useFitPageSize.ts';

/** Rows per page until the table can be measured; after that the page size fits the window. */
const PAGE_SIZE = 8;
const regions = ['India', 'United States', 'Singapore', 'United Kingdom'];
const plans = ['Enterprise', 'Growth', 'Starter'];

interface Row {
  tenant: Tenant;
  orgs: number;
  workspaces: number;
  channels: number;
}

const toneOf = (status: string): BadgeTone =>
  status === 'Active'
    ? 'success'
    : status === 'Trial'
      ? 'warning'
      : status === 'Inactive' || status === 'Suspend'
        ? 'danger'
        : 'info';

function EditTenantDialog({ tenant, onClose }: Readonly<{ tenant: Tenant; onClose: () => void }>) {
  const toast = useToast();
  const [name, setName] = useState(tenant.name);
  const [region, setRegion] = useState(tenant.region);
  const [plan, setPlan] = useState(tenant.plan);
  const [status, setStatus] = useState<string>(tenant.status);
  return (
    <FormDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      eyebrow="TENANT PROFILE"
      title={`Edit Tenant — ${tenant.name}`}
      closeLabel="Close"
      submitLabel="Save Tenant"
      cancelLabel="Cancel"
      onSubmit={() => {
        saveTenant(tenant.id, {
          name: name.trim() || tenant.name,
          region: region.trim() || tenant.region,
          plan,
          status: asStatus(status),
        });
        toast.show({ title: 'Tenant saved ✓', tone: 'success' });
      }}
    >
      <div className="grid grid-cols-2 gap-m">
        <Input label="Tenant Name" value={name} onChange={(e) => setName(e.target.value)} />
        <Input label="Region" value={region} onChange={(e) => setRegion(e.target.value)} />
        <Select
          label="Plan"
          value={plan}
          onValueChange={(v) => v && setPlan(v)}
          options={plans.map((p) => ({ value: p, label: p }))}
        />
        <Select
          label="Status"
          value={status}
          onValueChange={(v) => v && setStatus(v)}
          options={statusOptions.map((s) => ({ value: s, label: s }))}
        />
      </div>
    </FormDialog>
  );
}

export function TenantsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const tenants = useStore((s) => s.tenants);
  const orgs = useStore((s) => s.orgs);
  const workspaces = useStore((s) => s.workspaces);
  const channels = useStore((s) => s.channels);
  const archivedCount = useStore((s) => s.archived.length);

  const [status, setStatus] = useState('All');
  const [search, setSearch] = useState('');
  const [region, setRegion] = useState('ALL');
  const [sort, setSort] = useState('name');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<Tenant | null>(null);
  const [archiving, setArchiving] = useState<Tenant | null>(null);

  const list = useMemo<Row[]>(() => {
    const q = search.trim().toLowerCase();
    const rows = tenants
      .filter(
        (t) =>
          (status === 'All' || t.status === status) &&
          (region === 'ALL' || t.region === region) &&
          (!q ||
            t.name.toLowerCase().includes(q) ||
            t.key.toLowerCase().includes(q) ||
            t.region.toLowerCase().includes(q) ||
            t.id.toLowerCase().includes(q)),
      )
      .map((tenant) => {
        const tOrgs = orgs.filter((o) => o.tenantId === tenant.id);
        const tWs = workspaces.filter((w) => tOrgs.some((o) => o.id === w.orgId));
        const tCh = channels.filter((c) => tWs.some((w) => w.id === c.wsId));
        return { tenant, orgs: tOrgs.length, workspaces: tWs.length, channels: tCh.length };
      });
    return rows.sort((a, b) =>
      sort === 'orgs' ? b.orgs - a.orgs : a.tenant.name.localeCompare(b.tenant.name),
    );
  }, [tenants, orgs, workspaces, channels, status, search, region, sort]);

  const tableRef = useRef<HTMLDivElement>(null);
  const pageSize = useFitPageSize(tableRef, { fallback: PAGE_SIZE, min: 2, max: 50 });
  const pageCount = Math.max(1, Math.ceil(list.length / pageSize));
  const current = Math.min(page, pageCount);
  const visible = list.slice((current - 1) * pageSize, current * pageSize);

  const columns: DataTableColumn<Row>[] = [
    {
      id: 'tenant',
      header: 'Tenant',
      cell: ({ tenant }) => (
        <div className="flex items-center gap-s">
          <Avatar name={tenant.name} decorative />
          <div>
            <strong className="font-semibold">{tenant.name}</strong>
            <div className="text-200 text-foreground-3">
              {tenant.key} · {tenant.admin}
            </div>
          </div>
        </div>
      ),
    },
    { id: 'region', header: 'Region', cell: ({ tenant }) => tenant.region },
    { id: 'plan', header: 'Plan', cell: ({ tenant }) => tenant.plan },
    {
      id: 'hierarchy',
      header: 'Hierarchy',
      cell: (row) => (
        <span className="text-foreground-3">
          {row.orgs} org · {row.workspaces} ws · {row.channels} ch
        </span>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      cell: ({ tenant }) => <Badge tone={toneOf(tenant.status)}>● {tenant.status}</Badge>,
    },
    {
      id: 'action',
      header: 'Action',
      cell: ({ tenant }) => (
        <div className="flex items-center gap-xs">
          <Button
            variant="ghost"
            aria-label={`Edit tenant ${tenant.name}`}
            icon={<IconEdit />}
            onClick={() => setEditing(tenant)}
          />
          <MenuButton
            variant="ghost"
            aria-label={`More actions for ${tenant.name}`}
            trigger="⋯"
            align="end"
            items={[
              {
                id: 'toggle',
                label: tenant.status === 'Active' ? 'Deactivate tenant' : 'Activate tenant',
                onSelect: () => {
                  const result = toggleTenantActive(tenant.id);
                  if (result)
                    toast.show({ title: `${result.name} is now ${result.status}`, tone: 'success' });
                },
              },
              {
                id: 'archive',
                label: 'Archive tenant',
                icon: <IconTrash />,
                danger: true,
                onSelect: () => setArchiving(tenant),
              },
            ]}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-l">
      <PageHeader
        title="Tenants"
        actions={
          <>
            <Button onClick={() => void navigate('/archived')}>Archived items ({archivedCount})</Button>
            <Button variant="primary" icon={<IconPlus />} onClick={() => void navigate('/tenants/new')}>
              Add Tenant
            </Button>
          </>
        }
      />
      <FilterBar
        label="Filter tenants"
        chips={{
          label: 'Status',
          hideLabel: true,
          options: statusFilters.map((s) => ({ value: s, label: s })),
          value: [status],
          onValueChange: (v) => {
            setStatus(v[0] ?? 'All');
            setPage(1);
          },
        }}
        search={{
          label: 'Search tenants',
          hideLabel: true,
          placeholder: 'Search name, key, region or id...',
          value: search,
          onValueChange: (v) => {
            setSearch(v);
            setPage(1);
          },
          clearLabel: 'Clear search',
          clearIcon: <span aria-hidden="true">×</span>,
        }}
        filters={[
          {
            id: 'region',
            label: 'Country',
            value: region,
            onValueChange: (v) => {
              setRegion(v);
              setPage(1);
            },
            options: [
              { value: 'ALL', label: 'All country' },
              ...regions.map((r) => ({ value: r, label: r })),
            ],
          },
          {
            id: 'sort',
            label: 'Sort',
            value: sort,
            onValueChange: setSort,
            options: [
              { value: 'name', label: 'Sort: Name' },
              { value: 'orgs', label: 'Sort: Most orgs' },
            ],
          },
        ]}
      />
      <div ref={tableRef}>
        <DataTable
          caption="Tenants"
          hideCaption
          columns={columns}
          rows={visible}
          getRowId={(row) => row.tenant.id}
          emptyState={{ title: 'No matching tenants.' }}
          pagination={{
            page: current,
            pageSize,
            total: list.length,
            onPageChange: setPage,
            labels: { navigation: 'Tenants pages', previous: '← Prev', next: 'Next →' },
            formatRange: ({ total }) => `Total: ${total} results`,
            formatPage: ({ page: p, pageCount: n }) => `Page ${p} of ${n}`,
          }}
        />
      </div>
      {editing ? <EditTenantDialog tenant={editing} onClose={() => setEditing(null)} /> : null}
      <ConfirmDialog
        open={archiving !== null}
        onOpenChange={(open) => {
          if (!open) setArchiving(null);
        }}
        tone="danger"
        eyebrow="CONFIRM ACTION"
        title="Archive Tenant?"
        description="This tenant will move to Archived items. You can restore it anytime."
        confirmLabel="Archive Tenant"
        cancelLabel="Cancel"
        onConfirm={() => {
          if (!archiving) return;
          const name = archiveTenant(archiving.id);
          if (name) toast.show({ title: 'Tenant moved to Archived items', tone: 'success' });
        }}
      >
        {archiving ? <strong>Tenant: {archiving.name}</strong> : null}
      </ConfirmDialog>
    </div>
  );
}
