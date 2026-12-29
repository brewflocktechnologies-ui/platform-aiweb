import { useMemo, useState } from 'react';
import {
  Badge,
  ConversationItem,
  SearchField,
  Tabs,
  Tooltip,
} from '@brewflocktechnologies-ui/react-components';
import { Info, Volume2, VolumeX, X } from 'lucide-react';
import { RECEIPT_LABEL, ReceiptTick } from './ReceiptTick.tsx';
import type { Conversation } from './types.ts';

type Filter = 'all' | 'unread' | 'online';

const FILTERS: readonly { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'unread', label: 'Unread' },
  { value: 'online', label: 'Online' },
];

interface Props {
  readonly conversations: readonly Conversation[];
  readonly selectedId: string;
  readonly typing: Readonly<Record<string, boolean>>;
  readonly onSelect: (id: string) => void;
  /** What the header badge says; the mock chat is the default. */
  readonly badge?: string;
  readonly badgeTone?: 'warning' | 'success' | 'danger';
  /** The detail behind the badge (connection, reason, error): shown in a tooltip on an info icon, not in the header. */
  readonly badgeDetail?: string;
  /** Below the large breakpoint the list gives way to the open conversation; from there up both show. */
  readonly narrowHidden?: boolean;
  /** The sound switch; left out, the list shows none. */
  readonly sound?: { readonly on: boolean; readonly toggle: () => void };
}

export function LiveChatList({
  conversations,
  selectedId,
  typing,
  onSelect,
  badge = 'Mock · not connected',
  badgeTone = 'warning',
  badgeDetail,
  narrowHidden = false,
  sound,
}: Props) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const counts = {
    all: conversations.length,
    unread: conversations.filter((c) => c.unread > 0).length,
    online: conversations.filter((c) => c.status === 'online').length,
  };
  const list = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((c) => {
      const last = c.messages.at(-1)?.text ?? '';
      const matches = q === '' || c.name.toLowerCase().includes(q) || last.toLowerCase().includes(q);
      const inTab = filter === 'all' || (filter === 'unread' ? c.unread > 0 : c.status === 'online');
      return matches && inTab;
    });
  }, [conversations, search, filter]);

  const body = (
    <>
      {list.length === 0 ? (
        <p className="m-0 p-l text-center text-foreground-3">
          {conversations.length === 0
            ? 'Waiting for visitors to start a chat.'
            : 'No chats match your filter.'}
        </p>
      ) : (
        <ul aria-label="Conversations" className="m-0 list-none p-0">
          {list.map((c) => {
            const last = c.messages.at(-1);
            return (
              <li key={c.id}>
                <ConversationItem
                  name={c.name}
                  presence={c.status}
                  presenceLabel={c.status === 'online' ? 'Online' : 'Offline'}
                  time={last?.timestamp}
                  preview={last?.text}
                  emptyPreview="No messages yet"
                  typing={typing[c.id] === true}
                  typingLabel="typing"
                  unread={c.unread}
                  unreadLabel={`${c.unread} unread`}
                  selected={c.id === selectedId}
                  sentByMe={last?.sender === 'agent'}
                  sentIcon={<ReceiptTick receipt={last?.receipt} />}
                  sentLabel={RECEIPT_LABEL[last?.receipt ?? 'delivered']}
                  onClick={() => onSelect(c.id)}
                />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );

  return (
    <section
      aria-label="Live chats"
      className={`${narrowHidden ? 'hidden' : 'flex'} w-full shrink-0 flex-col overflow-hidden border-e border-stroke-1 lg:flex lg:w-80`}
    >
      <header className="flex h-14 shrink-0 items-center justify-between gap-s border-b border-stroke-1 px-m">
        <h2 className="m-0 text-300 font-semibold text-foreground-1">Live Chats</h2>
        <div className="flex items-center gap-xs">
          {sound ? (
            <button
              type="button"
              onClick={sound.toggle}
              aria-pressed={sound.on}
              aria-label={sound.on ? 'Mute message sound' : 'Unmute message sound'}
              className="grid size-8 cursor-pointer place-items-center rounded-medium border-0 bg-transparent text-foreground-3 hover:bg-background-2"
            >
              {sound.on ? <Volume2 size={16} aria-hidden /> : <VolumeX size={16} aria-hidden />}
            </button>
          ) : null}
          <Badge tone={badgeTone}>
            <span className="inline-flex items-center gap-xxs">
              {badge}
              {badgeDetail ? (
                <Tooltip text={badgeDetail} placement="bottom">
                  <button
                    type="button"
                    aria-label="Connection details"
                    className="-m-1 inline-grid size-6 cursor-pointer place-items-center rounded-medium border-0 bg-transparent p-0 text-current focus-visible:focus-ring"
                  >
                    <Info size={14} aria-hidden />
                  </button>
                </Tooltip>
              ) : null}
            </span>
          </Badge>
        </div>
      </header>
      <div className="flex shrink-0 flex-col gap-s border-b border-stroke-2 p-s">
        <p className="m-0 text-200 text-foreground-3">{counts.online} online</p>
        <SearchField
          label="Search chats"
          hideLabel
          placeholder="Search users or messages..."
          value={search}
          onValueChange={setSearch}
          onClear={() => setSearch('')}
          clearLabel="Clear search"
          clearIcon={<X size={14} aria-hidden />}
        />
      </div>
      <Tabs
        label="Filter chats"
        value={filter}
        onValueChange={(value) => setFilter(value as Filter)}
        items={FILTERS.map(({ value, label }) => ({
          value,
          label: `${label} ${counts[value]}`,
          content: value === filter ? body : undefined,
        }))}
        className="min-h-0 flex-1"
        headerClassName="shrink-0 border-b border-stroke-2 px-s"
        panelClassName="overflow-y-auto"
      />
    </section>
  );
}
