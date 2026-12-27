import { useState } from 'react';
import { DetailsRail } from '@brewflocktechnologies-ui/react-components';
import { ChevronLeft } from 'lucide-react';
import { detailsTabs, type DetailsTab } from '../features/archives/ArchivesDetails.tsx';
import { LiveChatArea } from '../features/live-chat/LiveChatArea.tsx';
import { LiveChatDetails } from '../features/live-chat/LiveChatDetails.tsx';
import { LiveChatList } from '../features/live-chat/LiveChatList.tsx';
import { useLiveChat } from '../features/live-chat/useLiveChat.ts';

/**
 * Chat: the chat dashboard's live chat (conversation list, thread with composer, visitor details). The dashboard gets
 * its visitors over Centrifugo; this page runs on mock conversations with a simulated visitor, and says so.
 */
export function ChatPage() {
  const chat = useLiveChat();
  const [draft, setDraft] = useState('');
  const [detailsOpen, setDetailsOpen] = useState(() => window.matchMedia('(min-width: 1500px)').matches);
  const [tab, setTab] = useState<DetailsTab>('info');
  const active = chat.conversations.find((c) => c.id === chat.selectedId);

  return (
    <div className="relative -mx-xxl -mt-l -mb-xl flex h-[calc(100dvh-3.6rem)] min-h-[32rem] overflow-hidden bg-surface-card">
      <h1 className="sr-only">Chat</h1>
      <LiveChatList
        conversations={chat.conversations}
        selectedId={chat.selectedId}
        typing={chat.typing}
        onSelect={chat.select}
      />
      {active ? (
        <LiveChatArea
          key={active.id}
          conversation={active}
          typing={chat.typing[active.id] === true}
          draft={draft}
          onDraftChange={setDraft}
          onSend={chat.send}
          onResolve={() => chat.resolve(active.id)}
        />
      ) : (
        <p className="m-0 grid flex-1 place-items-center p-l text-center text-foreground-3">
          {chat.conversations.length === 0
            ? 'Live Chat Platform. Conversations appear here when visitors start a chat.'
            : 'Select a conversation to start chatting.'}
        </p>
      )}
      {active && detailsOpen ? (
        <div className="absolute inset-y-0 end-0 z-10 flex bg-surface-card shadow-8 min-[1500px]:static min-[1500px]:shadow-none">
          <LiveChatDetails
            conversation={active}
            tab={tab}
            onTabChange={setTab}
            onHide={() => setDetailsOpen(false)}
            onAddNote={(text) => chat.addNote(active.id, text)}
            onInsert={setDraft}
          />
        </div>
      ) : null}
      {active && !detailsOpen ? (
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
