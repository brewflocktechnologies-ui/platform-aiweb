import { useState } from 'react';
import { Plus } from 'lucide-react';
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  type DataTableSort,
} from '@brewflocktechnologies-ui/react-components';
import { tenants, type Tenant } from '../mock/data.ts';

export function TenantsPage() {
  const [sort, setSort] = useState<DataTableSort | null>({ columnId: 'name', direction: 'ascending' });
  const rows = [...tenants].sort((a, b) => {
    const key = (sort?.columnId ?? 'name') as keyof Tenant;
    const result = String(a[key]).localeCompare(String(b[key]), undefined, { numeric: true });
    return sort?.direction === 'descending' ? -result : result;
  });

  return (
    <div className="flex flex-col gap-l">
      <PageHeader
        title="Tenants"
        description="Every customer of the platform."
        actions={
          <Button variant="primary" icon={<Plus size={16} aria-hidden />}>
            Add tenant
          </Button>
        }
      />
      <DataTable<Tenant>
        caption="Tenants"
        hideCaption
        rows={rows}
        getRowId={(row) => row.id}
        sort={sort}
        onSortChange={setSort}
        columns={[
          { id: 'name', header: 'Tenant', accessor: 'name', sortable: true, primary: true },
          { id: 'region', header: 'Region', accessor: 'region', sortable: true },
          { id: 'plan', header: 'Plan', accessor: 'plan', sortable: true },
          {
            id: 'status',
            header: 'Status',
            cell: (row) => <Badge tone={row.status === 'Active' ? 'success' : 'neutral'}>{row.status}</Badge>,
          },
          { id: 'seats', header: 'Seats', accessor: 'seats', align: 'end', sortable: true },
        ]}
      />
    </div>
  );
}
