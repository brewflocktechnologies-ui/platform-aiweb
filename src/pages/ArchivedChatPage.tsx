import { useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  PageHeader,
  SearchField,
  useToast,
  type BadgeTone,
  type DataTableColumn,
} from '@brewflocktechnologies-ui/react-components';
import { X } from 'lucide-react';
import { deleteThread, restoreThread } from '../features/chat/chat.ts';
import { useStore, type Thread } from '../mock/store.ts';
import { Messages } from './ChatPage.tsx';

const tone: Record<Thread['status'], BadgeTone> = {
  'Needs Reply': 'warning',
  'AI Handling': 'info',
  Resolved: 'success',
};

export function ArchivedChatPage() {
  const threads = useStore((s) => s.threads);
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [viewing, setViewing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Thread | null>(null);

  const archived = useMemo(
    () =>
      threads.filter(
        (t) => t.archived && `${t.customer} ${t.channel}`.toLowerCase().includes(search.trim().toLowerCase()),
      ),
    [threads, search],
  );
  const viewed = threads.find((t) => t.id === viewing && t.archived);

  const columns: DataTableColumn<Thread>[] = [
    { id: 'customer', header: 'Customer', accessor: 'customer', primary: true },
    { id: 'channel', header: 'Channel', accessor: 'channel' },
    { id: 'status', header: 'Status', cell: (t) => <Badge tone={tone[t.status]}>{t.status}</Badge> },
    {
      id: 'last',
      header: 'Last message',
      cell: (t) => <span className="text-foreground-2">{t.messages.at(-1)?.text}</span>,
    },
    {
      id: 'action',
      header: 'Action',
      cell: (t) => (
        <div className="flex items-center gap-xs">
          <Button size="small" onClick={() => setViewing(t.id)}>
            View
          </Button>
          <Button
            size="small"
            onClick={() => {
              restoreThread(t.id);
              if (viewing === t.id) setViewing(null);
              toast.show({ title: `${t.customer} restored to Chat`, tone: 'success' });
            }}
          >
            Restore
          </Button>
          <Button size="small" variant="danger" onClick={() => setDeleting(t)}>
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-l">
      <PageHeader
        title="Archived chat"
        description="Conversations you archived. Restore one to answer it again."
      />
      <div className="max-w-3xl">
        <SearchField
          label="Search archived chats"
          hideLabel
          placeholder="Search customer or channel..."
          value={search}
          onValueChange={setSearch}
          onClear={() => setSearch('')}
          clearLabel="Clear search"
          clearIcon={<X size={14} aria-hidden />}
        />
      </div>
      <DataTable<Thread>
        caption="Archived chats"
        hideCaption
        rows={archived}
        getRowId={(t) => t.id}
        columns={columns}
        emptyState={{ title: 'No archived chats.', headingLevel: 2 }}
      />
      {viewed ? (
        <Card
          title={viewed.customer}
          headingLevel={2}
          subtitle={`${viewed.channel} · ${viewed.status}`}
          actions={
            <Button size="small" onClick={() => setViewing(null)}>
              Close
            </Button>
          }
        >
          <Messages thread={viewed} />
        </Card>
      ) : null}
      {deleting ? (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) setDeleting(null);
          }}
          title="Delete permanently?"
          eyebrow="Archived chat"
          tone="danger"
          description={`${deleting.customer}'s conversation will be deleted for good. This cannot be undone.`}
          confirmLabel="Delete"
          cancelLabel="Cancel"
          onConfirm={() => {
            deleteThread(deleting.id);
            toast.show({ title: `${deleting.customer} permanently deleted`, tone: 'success' });
            setDeleting(null);
          }}
        />
      ) : null}
    </div>
  );
}
