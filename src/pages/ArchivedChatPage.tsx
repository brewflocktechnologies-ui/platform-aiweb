import { useState } from 'react';
import { DetailsRail } from '@brewflocktechnologies-ui/react-components';
import { ChevronLeft } from 'lucide-react';
import { ArchivesDetails, detailsTabs, type DetailsTab } from '../features/archives/ArchivesDetails.tsx';
import { ArchivesList } from '../features/archives/ArchivesList.tsx';
import { ArchivesTranscript } from '../features/archives/ArchivesTranscript.tsx';
import { MOCK_ARCHIVED_CHATS, TOTAL_ARCHIVED_COUNT } from '../features/archives/mock.ts';
import type { ArchivedChat } from '../features/archives/types.ts';

/** Archived chat: the chat dashboard's three panes (archives list, transcript, customer details) on mock data. */
export function ArchivedChatPage() {
  const [chats, setChats] = useState<ArchivedChat[]>(MOCK_ARCHIVED_CHATS);
  const [selectedId, setSelectedId] = useState('chat-5');
  const [detailsOpen, setDetailsOpen] = useState(() => window.matchMedia('(min-width: 1500px)').matches);
  const [tab, setTab] = useState<DetailsTab>('info');
  const chat = chats.find((c) => c.id === selectedId) ?? chats[0];

  const changeTags = (id: string, change: (tags: string[]) => string[]) =>
    setChats((prev) => prev.map((c) => (c.id === id ? { ...c, tags: change(c.tags) } : c)));

  return (
    <div className="relative -mx-xxl -mt-l -mb-xl flex h-[calc(100dvh-3.6rem)] min-h-[32rem] overflow-hidden bg-surface-card">
      <h1 className="sr-only">Archived chat</h1>
      <ArchivesList
        chats={chats}
        selectedId={selectedId}
        onSelect={setSelectedId}
        totalCount={TOTAL_ARCHIVED_COUNT}
      />
      {chat ? (
        <ArchivesTranscript
          chat={chat}
          onNavigate={setSelectedId}
          onAddTag={(id, tag) => changeTags(id, (tags) => (tags.includes(tag) ? tags : [...tags, tag]))}
          onRemoveTag={(id, tag) => changeTags(id, (tags) => tags.filter((t) => t !== tag))}
        />
      ) : (
        <p className="m-0 grid flex-1 place-items-center text-foreground-3">
          Select an archived chat to inspect.
        </p>
      )}
      {chat && detailsOpen ? (
        <div className="absolute inset-y-0 end-0 z-10 flex bg-surface-card shadow-8 min-[1500px]:static min-[1500px]:shadow-none">
          <ArchivesDetails chat={chat} tab={tab} onTabChange={setTab} onHide={() => setDetailsOpen(false)} />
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
    </div>
  );
}
