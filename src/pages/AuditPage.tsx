import { useMemo, useState } from 'react';
import {
  DataTable,
  FilterBar,
  PageHeader,
  type DataTableColumn,
} from '@brewflocktechnologies-ui/react-components';
import { X } from 'lucide-react';
import { formatPageOf, formatTotal, pageOf, pagerLabels } from '../features/channels/channels.ts';
import { useStore, type Activity } from '../mock/store.ts';

const columns: DataTableColumn<Activity>[] = [
  { id: 'actor', header: 'ACTOR', cell: (a) => <strong>{a.actor}</strong> },
  { id: 'action', header: 'ACTION', accessor: 'action' },
  { id: 'target', header: 'TARGET', accessor: 'target' },
  { id: 'time', header: 'TIME', cell: (a) => <span className="text-foreground-3">{a.time}</span> },
];

export function AuditPage() {
  const activity = useStore((s) => s.activity);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const q = search.trim().toLowerCase();
  const list = useMemo(
    () =>
      activity.filter(
        (a) =>
          !q ||
          a.actor.toLowerCase().includes(q) ||
          a.action.toLowerCase().includes(q) ||
          a.target.toLowerCase().includes(q),
      ),
    [activity, q],
  );
  const shown = pageOf(list, page);

  return (
    <div className="flex flex-col gap-l">
      <PageHeader
        title="Audit Trail"
        actions={
          <FilterBar
            label="Filter audit trail"
            search={{
              label: 'Search audit trail',
              hideLabel: true,
              placeholder: 'Search audit trail...',
              value: search,
              onValueChange: (value) => {
                setSearch(value);
                setPage(1);
              },
              clearLabel: 'Clear search',
              clearIcon: <X aria-hidden="true" size={14} />,
            }}
          />
        }
      />
      <DataTable
        caption="Audit trail"
        hideCaption
        columns={columns}
        rows={shown.rows}
        getRowId={(a) => `${a.time}|${a.actor}|${a.action}|${a.target}|${activity.indexOf(a)}`}
        emptyState={{ title: 'No matching activity.' }}
        pagination={{
          page: shown.page,
          pageSize: 6,
          total: list.length,
          onPageChange: setPage,
          labels: pagerLabels,
          formatRange: formatTotal,
          formatPage: formatPageOf,
        }}
      />
    </div>
  );
}
