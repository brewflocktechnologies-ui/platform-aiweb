import { useMemo, useState } from 'react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  SearchField,
  SegmentedControl,
  Select,
  Textarea,
  useToast,
  type BadgeTone,
} from '@brewflocktechnologies-ui/react-components';
import { X } from 'lucide-react';
import { archiveThread, resolveThread, sendMessage, type ComposerMode } from '../features/chat/chat.ts';
import { useStore, type Thread } from '../mock/store.ts';

const tone: Record<Thread['status'], BadgeTone> = {
  'Needs Reply': 'warning',
  'AI Handling': 'info',
  Resolved: 'success',
};

const filters = ['All', 'Needs Reply', 'AI Handling', 'Resolved'] as const;

export function Messages({ thread }: Readonly<{ thread: Thread }>) {
  return (
    <ol className="m-0 flex list-none flex-col gap-s p-0" aria-label={`Conversation with ${thread.customer}`}>
      {thread.messages.map((message, index) => {
        const mine = message.from !== 'customer';
        const note = message.from === 'note';
        return (
          <li key={index} className={mine ? 'flex justify-end' : 'flex justify-start'}>
            <p
              className={
                'm-0 max-w-3xl rounded-large border px-m py-s ' +
                (note
                  ? 'border-warning-border bg-warning-background text-warning-foreground'
                  : mine
                    ? 'border-brand-stroke bg-brand text-on-brand'
                    : 'border-stroke-1 bg-background-2 text-foreground-1')
              }
            >
              {note ? <span className="font-semibold">Internal note: </span> : null}
              {message.text}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

export function ChatPage() {
  const threads = useStore((s) => s.threads);
  const toast = useToast();
  const [status, setStatus] = useState<string>('Needs Reply');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState('th1');
  const [mode, setMode] = useState<ComposerMode>('reply');
  const [draft, setDraft] = useState('');
  const [confirmArchive, setConfirmArchive] = useState(false);

  const open = useMemo(() => threads.filter((t) => !t.archived), [threads]);
  const list = useMemo(
    () =>
      open.filter(
        (t) =>
          (status === 'All' || t.status === status) &&
          `${t.customer} ${t.channel} ${t.messages.map((m) => m.text).join(' ')}`
            .toLowerCase()
            .includes(search.trim().toLowerCase()),
      ),
    [open, status, search],
  );
  const thread = open.find((t) => t.id === selected) ?? list[0];

  const count = (value: string) =>
    value === 'All' ? open.length : open.filter((t) => t.status === value).length;

  function send() {
    if (!thread || !draft.trim()) return;
    sendMessage(thread.id, draft, mode);
    setDraft('');
    toast.show({ title: mode === 'note' ? 'Note added' : 'Reply sent', tone: 'success' });
  }

  return (
    <div className="flex flex-col gap-l">
      <PageHeader
        title="Chat"
        description="Conversations from every channel, waiting for a reply or handled by AI."
      />
      <div className="grid grid-cols-1 items-start gap-m lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Card title="Conversations" headingLevel={2}>
          <div className="flex flex-col gap-s">
            <SearchField
              label="Search conversations"
              hideLabel
              placeholder="Search customer, channel or message..."
              value={search}
              onValueChange={setSearch}
              onClear={() => setSearch('')}
              clearLabel="Clear search"
              clearIcon={<X size={14} aria-hidden />}
            />
            <Select
              label="Status"
              value={status}
              onValueChange={(value) => value && setStatus(value)}
              options={filters.map((value) => ({ value, label: `${value} (${count(value)})` }))}
            />
            {list.length === 0 ? (
              <EmptyState title="No matching conversations" headingLevel={3} />
            ) : (
              <ul className="m-0 flex list-none flex-col gap-xs p-0">
                {list.map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      aria-current={t.id === thread?.id ? 'true' : undefined}
                      onClick={() => setSelected(t.id)}
                      className={
                        'flex w-full cursor-pointer items-start gap-s rounded-medium border p-s text-start ' +
                        (t.id === thread?.id
                          ? 'border-brand-stroke bg-background-2'
                          : 'border-stroke-1 bg-surface-card hover:bg-background-subtle-hover')
                      }
                    >
                      <Avatar name={t.customer} decorative />
                      <span className="flex min-w-0 flex-1 flex-col gap-xxs">
                        <span className="flex items-center justify-between gap-s">
                          <span className="font-semibold text-foreground-1">{t.customer}</span>
                          <span className="text-foreground-3">{t.wait > 0 ? `${t.wait}m` : '—'}</span>
                        </span>
                        <span className="truncate text-foreground-2">{t.messages.at(-1)?.text}</span>
                        <span className="flex items-center gap-xs">
                          <Badge tone={tone[t.status]}>{t.status}</Badge>
                          <span className="text-foreground-3">{t.channel}</span>
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        {thread ? (
          <Card
            title={thread.customer}
            headingLevel={2}
            subtitle={`${thread.channel} · ${thread.status}`}
            actions={
              <div className="flex gap-xs">
                <Button
                  size="small"
                  onClick={() => resolveThread(thread.id)}
                  disabled={thread.status === 'Resolved'}
                >
                  Resolve
                </Button>
                <Button size="small" variant="danger" onClick={() => setConfirmArchive(true)}>
                  Archive chat
                </Button>
              </div>
            }
          >
            <div className="flex flex-col gap-m">
              <Messages thread={thread} />
              <div className="flex flex-col gap-s">
                <SegmentedControl
                  label="Composer mode"
                  value={mode}
                  onValueChange={(value) => setMode(value as ComposerMode)}
                  items={[
                    { value: 'reply', label: 'Reply' },
                    { value: 'note', label: 'Internal note' },
                  ]}
                />
                <Textarea
                  label={mode === 'note' ? 'Internal note' : 'Reply to customer'}
                  hideLabel
                  placeholder={mode === 'note' ? 'Write a note only your team sees...' : 'Write a reply...'}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                />
                <div className="flex justify-end">
                  <Button variant="primary" onClick={send} disabled={!draft.trim()}>
                    {mode === 'note' ? 'Add note' : 'Send reply'}
                  </Button>
                </div>
              </div>
            </div>
            <ConfirmDialog
              open={confirmArchive}
              onOpenChange={setConfirmArchive}
              title="Archive chat?"
              eyebrow="Chat"
              tone="danger"
              description={`${thread.customer}'s conversation moves to Archived chat. You can restore it there.`}
              confirmLabel="Archive"
              cancelLabel="Cancel"
              onConfirm={() => {
                archiveThread(thread.id);
                setConfirmArchive(false);
                toast.show({ title: `${thread.customer} moved to Archived chat`, tone: 'success' });
              }}
            />
          </Card>
        ) : (
          <EmptyState title="No conversation selected" headingLevel={2} />
        )}
      </div>
    </div>
  );
}
