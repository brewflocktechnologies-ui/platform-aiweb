import { useState } from 'react';
import {
  Button,
  ConfirmDialog,
  DataTable,
  PageHeader,
  useToast,
  type DataTableColumn,
} from '@brewflocktechnologies-ui/react-components';
import { deleteArchived, restoreArchived } from '../features/archive/restore.ts';
import { IconTrash } from '../icons.tsx';
import { useStore, type Archived } from '../mock/store.ts';

const kindLabel: Record<Archived['kind'], string> = {
  tenant: 'Tenant',
  org: 'Organization',
  workspace: 'Workspace',
  channel: 'Channel',
  user: 'User',
  agent: 'AI Agent',
};

export function ArchivedPage() {
  const toast = useToast();
  const archived = useStore((s) => s.archived);
  const [deleting, setDeleting] = useState<Archived | null>(null);

  const columns: DataTableColumn<Archived>[] = [
    { id: 'resource', header: 'Resource', cell: (a) => <strong className="font-semibold">{a.label}</strong> },
    { id: 'type', header: 'Type', cell: (a) => kindLabel[a.kind] },
    { id: 'path', header: 'Original path', accessor: 'detail' },
    { id: 'at', header: 'Archived at', accessor: 'archivedAt' },
    {
      id: 'action',
      header: 'Action',
      cell: (a) => (
        <div className="flex items-center gap-s">
          <Button
            size="small"
            aria-label={`Restore ${a.label}`}
            onClick={() => {
              restoreArchived(a.id);
              toast.show({ title: `Restored ${a.label}`, tone: 'success' });
            }}
          >
            Restore
          </Button>
          <Button
            variant="ghost"
            aria-label={`Delete ${a.label} permanently`}
            icon={<IconTrash />}
            onClick={() => setDeleting(a)}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-l">
      <PageHeader title="Archived Items" />
      <DataTable
        caption="Archived items"
        hideCaption
        columns={columns}
        rows={archived}
        getRowId={(a) => a.id}
        emptyState={{ title: 'No deleted items.' }}
      />
      <ConfirmDialog
        open={deleting !== null}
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
          if (!deleting) return;
          deleteArchived(deleting.id);
          toast.show({ title: `${deleting.label} permanently deleted`, tone: 'success' });
        }}
      >
        {deleting ? (
          <strong>
            {kindLabel[deleting.kind]}: {deleting.label}
          </strong>
        ) : null}
      </ConfirmDialog>
    </div>
  );
}
