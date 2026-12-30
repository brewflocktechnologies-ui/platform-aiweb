import { useState, type ReactNode } from 'react';
import { Button, DetailsRail } from '@brewflocktechnologies-ui/react-components';
import { ChevronLeft } from 'lucide-react';
import { ArchivesDetails, detailsTabs, type DetailsTab } from '../features/archives/ArchivesDetails.tsx';
import { ArchivesList } from '../features/archives/ArchivesList.tsx';
import { ArchivesTranscript } from '../features/archives/ArchivesTranscript.tsx';
import { MOCK_ARCHIVED_CHATS, TOTAL_ARCHIVED_COUNT } from '../features/archives/mock.ts';
import type { ArchivedChat } from '../features/archives/types.ts';
import type { CoreSession } from '../features/live-chat/core/api.ts';
import { ConnectPanel } from '../features/live-chat/core/ConnectPanel.tsx';
import { useCoreSessions } from '../features/live-chat/core/CoreSessions.tsx';
import { SessionExpired } from '../features/live-chat/core/SessionExpired.tsx';
import { useCoreArchive } from '../features/live-chat/core/useCoreArchive.ts';

interface ViewProps {
  readonly chats: readonly ArchivedChat[];
  readonly selectedId: string;
  readonly onSelect: (id: string) => void;
  readonly totalCount: number;
  readonly onAddTag?: (id: string, tag: string) => void;
  readonly onRemoveTag?: (id: string, tag: string) => void;
  /** Live (platform-core) mode, dev only. */
  readonly live?: {
    readonly loading: boolean;
    readonly error: string;
    readonly hasMore: boolean;
    readonly onLoadMore: () => void;
    readonly onRefresh: () => void;
    readonly onRetryTranscript: (id: string) => void;
  };
  readonly children?: ReactNode;
}

/** The chat dashboard's three panes: archives list, transcript, customer details. */
function ArchivesView({
  chats,
  selectedId,
  onSelect,
  totalCount,
  onAddTag,
  onRemoveTag,
  live,
  children,
}: ViewProps) {
  const [detailsOpen, setDetailsOpen] = useState(() => window.matchMedia('(min-width: 1500px)').matches);
  const [tab, setTab] = useState<DetailsTab>('info');
  const chat = chats.find((c) => c.id === selectedId) ?? chats[0];

  return (
    <div className="relative -mx-xxl -mt-l -mb-xl flex min-h-[32rem] grow basis-0 overflow-hidden bg-surface-card">
      <h1 className="sr-only">Archived chat</h1>
      <ArchivesList
        chats={chats}
        selectedId={selectedId}
        onSelect={onSelect}
        totalCount={totalCount}
        live={live}
      />
      {chat ? (
        <ArchivesTranscript
          chat={chat}
          onNavigate={onSelect}
          onAddTag={(id, tag) => onAddTag?.(id, tag)}
          onRemoveTag={(id, tag) => onRemoveTag?.(id, tag)}
          live={Boolean(live)}
          onRetry={live?.onRetryTranscript}
        />
      ) : (
        <p className="m-0 grid flex-1 place-items-center text-foreground-3">
          {live ? 'No closed chat to show.' : 'Select an archived chat to inspect.'}
        </p>
      )}
      {chat && detailsOpen ? (
        <div className="absolute inset-y-0 end-0 z-10 flex bg-surface-card shadow-8 min-[1500px]:static min-[1500px]:shadow-none">
          <ArchivesDetails
            chat={chat}
            tab={tab}
            onTabChange={setTab}
            onHide={() => setDetailsOpen(false)}
            live={Boolean(live)}
          />
        </div>
      ) : null}
      {chat && !detailsOpen ? (
        <DetailsRail
          label="Details panel"
          items={detailsTabs.map(({ value, label, icon }) => ({ value, label, icon }))}
          openLabel="Open Details Panel"
          openIcon={<ChevronLeft size={16} aria-hidden />}
          onOpen={(value) => {
            if (value) setTab(value as DetailsTab);
            setDetailsOpen(true);
          }}
        />
      ) : null}
      {children}
    </div>
  );
}

/** The mock archive; in development a panel connects it to a local platform-core. */
function MockArchive({ onConnect }: { readonly onConnect?: (session: CoreSession) => void }) {
  const [chats, setChats] = useState<ArchivedChat[]>(MOCK_ARCHIVED_CHATS);
  const [selectedId, setSelectedId] = useState('chat-5');
  const changeTags = (id: string, change: (tags: string[]) => string[]) =>
    setChats((prev) => prev.map((c) => (c.id === id ? { ...c, tags: change(c.tags) } : c)));

  return (
    <ArchivesView
      chats={chats}
      selectedId={selectedId}
      onSelect={setSelectedId}
      totalCount={TOTAL_ARCHIVED_COUNT}
      onAddTag={(id, tag) => changeTags(id, (tags) => (tags.includes(tag) ? tags : [...tags, tag]))}
      onRemoveTag={(id, tag) => changeTags(id, (tags) => tags.filter((t) => t !== tag))}
    >
      {onConnect ? <ConnectPanel who="supervisor" onConnect={onConnect} /> : null}
    </ArchivesView>
  );
}

/** Dev only: the workspace's closed chats from platform-core (what a supervisor token may list). */
function CoreArchive({
  session,
  onDisconnect,
  onReconnect,
}: {
  readonly session: CoreSession;
  readonly onDisconnect: () => void;
  readonly onReconnect: (token: string) => void;
}) {
  const archive = useCoreArchive(session);
  return (
    <ArchivesView
      chats={archive.chats}
      selectedId={archive.selectedId}
      onSelect={archive.select}
      totalCount={archive.chats.length}
      live={{
        loading: archive.loading,
        error: archive.error,
        hasMore: archive.hasMore,
        onLoadMore: () => void archive.loadMore(),
        onRefresh: () => void archive.refresh(),
        onRetryTranscript: archive.retryTranscript,
      }}
    >
      {archive.expired ? (
        <SessionExpired
          whose="supervisor"
          onReconnect={onReconnect}
          keeps="The closed chats already loaded stay as they are."
        />
      ) : null}
      <div className="absolute bottom-m start-m z-20">
        <Button type="button" variant="secondary" onClick={onDisconnect}>
          Disconnect
        </Button>
      </div>
    </ArchivesView>
  );
}

/**
 * Archived chat: the chat dashboard's three panes (archives list, transcript, customer details). By default it runs
 * on mock chats. In development (`pnpm dev`) it can instead list the real closed chats of a local platform-core
 * with a supervisor's token; what core does not store (email, location, tags, notes) is shown as not stored.
 */
export function ArchivedChatPage() {
  const { archive: session, setArchive: setSession } = useCoreSessions();
  if (import.meta.env.DEV && session)
    return (
      <CoreArchive
        session={session}
        onDisconnect={() => setSession(null)}
        onReconnect={(token) => setSession({ ...session, token })}
      />
    );
  return <MockArchive onConnect={import.meta.env.DEV ? setSession : undefined} />;
}
