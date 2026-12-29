import { useMemo, useState } from 'react';
import { Button, MenuButton, Popover, SearchField, Tag } from '@brewflocktechnologies-ui/react-components';
import { ChevronDown, Plus, RefreshCw, X } from 'lucide-react';
import { filterChats, tagTone, type SortOrder } from './archives.ts';
import { TAG_FILTERS } from './details.ts';
import type { ArchivedChat } from './types.ts';

interface Props {
  readonly chats: readonly ArchivedChat[];
  readonly selectedId: string;
  readonly onSelect: (id: string) => void;
  readonly totalCount: number;
  /** Live (platform-core) mode: what is loaded, and how to load more or again. */
  readonly live?: {
    readonly loading: boolean;
    readonly error: string;
    readonly hasMore: boolean;
    readonly onLoadMore: () => void;
    readonly onRefresh: () => void;
  };
}

function Row({
  chat,
  selected,
  onSelect,
}: Readonly<{ chat: ArchivedChat; selected: boolean; onSelect: () => void }>) {
  return (
    <button
      type="button"
      aria-current={selected ? 'true' : undefined}
      onClick={onSelect}
      className={
        'flex w-full cursor-pointer flex-col gap-xxs border-b border-s-4 border-stroke-2 px-m py-s text-start ' +
        (selected
          ? 'border-s-brand bg-background-2'
          : 'border-s-transparent hover:bg-background-subtle-hover')
      }
    >
      <span className="flex items-center justify-between gap-s">
        <span className="truncate font-semibold text-foreground-1">{chat.customerName}</span>
        <span className="shrink-0 text-foreground-3">{chat.date}</span>
      </span>
      <span className="text-foreground-3">Agent: {chat.agent}</span>
      <span className="flex items-start justify-between gap-s">
        <span className="line-clamp-1 flex-1 text-foreground-2">{chat.snippet}</span>
        <span
          className="grid min-w-5 shrink-0 place-items-center rounded-circular border border-stroke-2 bg-background-2 px-xxs text-foreground-2"
          aria-label={`${chat.messageCount} messages`}
        >
          {chat.messageCount}
        </span>
      </span>
      {chat.tags.length > 0 ? (
        <span className="mt-xxs flex flex-wrap items-center gap-xs">
          <span className="size-2 rounded-circular bg-success-foreground" role="img" aria-label="Closed" />
          {chat.tags.map((tag) => (
            <Tag key={tag} tone={tagTone(tag)}>
              {tag}
            </Tag>
          ))}
        </span>
      ) : null}
    </button>
  );
}

export function ArchivesList({ chats, selectedId, onSelect, totalCount, live }: Props) {
  const [search, setSearch] = useState('');
  const [order, setOrder] = useState<SortOrder>('newest');
  const [tag, setTag] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const list = useMemo(() => filterChats(chats, search, tag, order), [chats, search, tag, order]);

  return (
    <section
      aria-label="Archives"
      className="flex w-80 shrink-0 flex-col overflow-hidden border-e border-stroke-1"
    >
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-stroke-1 px-m">
        <h2 className="m-0 text-300 font-semibold text-foreground-1">Archives</h2>
        <Button
          variant="ghost"
          aria-label={live ? 'Refresh archive' : 'Export or refresh'}
          icon={<RefreshCw size={16} aria-hidden />}
          onClick={live?.onRefresh}
          disabled={live?.loading}
        />
      </header>

      <div className="flex shrink-0 flex-col gap-s border-b border-stroke-2 p-s">
        <SearchField
          label="Search in archives"
          hideLabel
          placeholder="Search in archives..."
          value={search}
          onValueChange={setSearch}
          onClear={() => setSearch('')}
          clearLabel="Clear search"
          clearIcon={<X size={14} aria-hidden />}
        />
        {live ? (
          <p className="m-0 text-foreground-3">Searches the chats loaded so far.</p>
        ) : (
          <div className="flex items-center gap-xs">
            <Popover
              open={filterOpen}
              onOpenChange={setFilterOpen}
              aria-label="Filter by tag"
              trigger={
                <Button size="small" icon={<Plus size={14} aria-hidden />}>
                  {tag ? `Filter: ${tag}` : 'Add filter'}
                </Button>
              }
            >
              <div className="flex flex-col gap-xxs p-xs">
                <p className="m-0 px-xs text-foreground-3">Filter by tag</p>
                {[null, ...TAG_FILTERS].map((value) => (
                  <Button
                    key={value ?? 'all'}
                    size="small"
                    variant={tag === value ? 'secondary' : 'ghost'}
                    onClick={() => {
                      setTag(value);
                      setFilterOpen(false);
                    }}
                  >
                    {value ?? 'All chats'}
                  </Button>
                ))}
              </div>
            </Popover>
            {tag ? (
              <Button size="small" variant="ghost" onClick={() => setTag(null)}>
                Clear
              </Button>
            ) : null}
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center justify-between border-b border-stroke-2 bg-background-2 px-m py-xs text-foreground-3">
        <span>
          {live
            ? `${totalCount.toLocaleString('en-US')}${live.hasMore ? '+' : ''} ${totalCount === 1 && !live.hasMore ? 'chat' : 'chats'} loaded`
            : `${totalCount.toLocaleString('en-US')} chats`}
        </span>
        <MenuButton
          variant="ghost"
          size="small"
          aria-label={`Sort chats: ${order === 'newest' ? 'Newest' : 'Oldest'}`}
          trigger={
            <span className="flex items-center gap-xxs">
              {order === 'newest' ? 'Newest' : 'Oldest'}
              <ChevronDown size={12} aria-hidden />
            </span>
          }
          align="end"
          items={[
            { id: 'newest', label: 'Newest', onSelect: () => setOrder('newest') },
            { id: 'oldest', label: 'Oldest', onSelect: () => setOrder('oldest') },
          ]}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {list.length === 0 && !(live && live.loading) ? (
          <p className="m-0 p-l text-center text-foreground-3">
            {live && chats.length === 0 && !live.error
              ? 'No closed chats yet. A chat appears here once it is resolved.'
              : 'No archived chats match your filter.'}
          </p>
        ) : (
          <ul aria-label="Archived chats" className="m-0 list-none p-0">
            {list.map((chat) => (
              <li key={chat.id}>
                <Row chat={chat} selected={chat.id === selectedId} onSelect={() => onSelect(chat.id)} />
              </li>
            ))}
          </ul>
        )}
        {live ? (
          <div className="flex flex-col items-center gap-s p-m text-foreground-3">
            {live.loading ? <p className="m-0">Loading…</p> : null}
            {live.error ? (
              <p role="alert" className="m-0 text-center text-danger-foreground">
                {live.error}
              </p>
            ) : null}
            {live.error ? (
              <Button size="small" onClick={live.onRefresh}>
                Retry
              </Button>
            ) : null}
            {live.hasMore && !live.loading && !live.error ? (
              <Button size="small" onClick={live.onLoadMore}>
                Load more
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
