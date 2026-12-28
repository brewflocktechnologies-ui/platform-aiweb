import { useState, type ReactNode } from 'react';
import { DetailsRail } from '@brewflocktechnologies-ui/react-components';
import { ChevronLeft } from 'lucide-react';
import { detailsTabs, type DetailsTab } from '../archives/ArchivesDetails.tsx';
import { LiveChatArea } from './LiveChatArea.tsx';
import { LiveChatDetails } from './LiveChatDetails.tsx';
import { LiveChatList } from './LiveChatList.tsx';
import { useMessageSound } from './sound.ts';
import type { Attachment, Conversation } from './types.ts';

/** What the chat screen needs from its source: the mock chat or the dev-only core chat. */
export interface ChatSource {
  readonly conversations: readonly Conversation[];
  readonly selectedId: string;
  readonly typing: Readonly<Record<string, boolean>>;
  readonly select: (id: string) => void;
  readonly send: (text: string, attachments?: Attachment[]) => void;
  readonly addNote: (id: string, text: string) => void;
  readonly resolve: (id: string) => void;
  /** Send a message that was refused again / drop it (message id as in `Message.id`). Left out: nothing fails. */
  readonly retry?: (messageId: string) => void;
  readonly discard?: (messageId: string) => void;
  /** False when files cannot be sent from this source; the default is true. */
  readonly canAttach?: boolean;
}

interface Props {
  readonly chat: ChatSource;
  readonly badge?: string;
  readonly badgeTone?: 'warning' | 'success' | 'danger';
  readonly emptyText?: string;
  /** Drawn over the screen (the dev connect panel). */
  readonly children?: ReactNode;
}

/** The chat dashboard's live chat: conversation list, thread with composer, visitor details. */
export function ChatView({ chat, badge, badgeTone, emptyText, children }: Props) {
  const [draft, setDraft] = useState('');
  const [detailsOpen, setDetailsOpen] = useState(() => window.matchMedia('(min-width: 1500px)').matches);
  const [tab, setTab] = useState<DetailsTab>('info');
  const sound = useMessageSound(chat.conversations);
  const active = chat.conversations.find((c) => c.id === chat.selectedId);

  return (
    <div className="relative -mx-xxl -mt-l -mb-xl flex min-h-[32rem] grow basis-0 overflow-hidden bg-surface-card">
      <h1 className="sr-only">Chat</h1>
      <LiveChatList
        conversations={chat.conversations}
        selectedId={chat.selectedId}
        typing={chat.typing}
        onSelect={chat.select}
        badge={badge}
        badgeTone={badgeTone}
        sound={sound}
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
          onRetry={chat.retry}
          onDiscard={chat.discard}
          canAttach={chat.canAttach}
        />
      ) : (
        <p className="m-0 grid flex-1 place-items-center p-l text-center text-foreground-3">
          {emptyText ??
            (chat.conversations.length === 0
              ? 'Live Chat Platform. Conversations appear here when visitors start a chat.'
              : 'Select a conversation to start chatting.')}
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
      {children}
    </div>
  );
}
