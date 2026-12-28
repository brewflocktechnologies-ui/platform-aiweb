import { useState } from 'react';
import {
  Avatar,
  Button,
  Composer,
  MenuButton,
  MessageBubble,
  MessageThread,
  TypingIndicator,
  useToast,
} from '@brewflocktechnologies-ui/react-components';
import { MoreHorizontal, Paperclip, Phone, Send, Video, X } from 'lucide-react';
import { RECEIPT_LABEL, ReceiptTick } from './ReceiptTick.tsx';
import type { Attachment, Conversation } from './types.ts';

interface Props {
  readonly conversation: Conversation;
  readonly typing: boolean;
  readonly draft: string;
  readonly onDraftChange: (value: string) => void;
  readonly onSend: (text: string, attachments?: Attachment[]) => void;
  readonly onResolve: () => void;
}

export function LiveChatArea({ conversation, typing, draft, onDraftChange, onSend, onResolve }: Props) {
  const toast = useToast();
  const [pending, setPending] = useState<Attachment[]>([]);
  const status = typing
    ? `${conversation.name} is typing…`
    : conversation.status === 'online'
      ? 'Online'
      : 'Offline';

  function submit(text: string) {
    onSend(text, pending);
    setPending([]);
    onDraftChange('');
  }

  const notConnected = (what: string) => () =>
    toast.show({ title: `${what} is not available in the mock chat`, tone: 'info' });

  return (
    <section
      aria-label={`Chat with ${conversation.name}`}
      className="flex min-w-0 flex-1 flex-col overflow-hidden"
    >
      <header className="flex h-14 shrink-0 items-center justify-between gap-s border-b border-stroke-1 px-m">
        <div className="flex min-w-0 items-center gap-s">
          <Avatar name={conversation.name} presence={conversation.status} />
          <div className="min-w-0">
            <h2 className="m-0 truncate text-300 font-semibold text-foreground-1">{conversation.name}</h2>
            <p className="m-0 truncate text-200 text-foreground-3">{status}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-xxs">
          <Button
            variant="ghost"
            aria-label="Start audio call"
            icon={<Phone size={16} aria-hidden />}
            onClick={notConnected('Calling')}
          />
          <Button
            variant="ghost"
            aria-label="Start video call"
            icon={<Video size={16} aria-hidden />}
            onClick={notConnected('Video calling')}
          />
          <MenuButton
            variant="ghost"
            aria-label="More options"
            trigger={<MoreHorizontal size={16} aria-hidden />}
            align="end"
            items={[{ id: 'resolve', label: 'Resolve chat', onSelect: onResolve }]}
          />
        </div>
      </header>

      <MessageThread
        label={`Message thread with ${conversation.name}`}
        scrollKey={`${conversation.id}-${conversation.messages.length}-${typing}`}
        announcement={typing ? `${conversation.name} is typing` : ''}
      >
        {conversation.messages.length === 0 ? (
          <p className="m-0 self-center text-foreground-3">
            No messages yet. Say hello to {conversation.name}.
          </p>
        ) : null}
        {conversation.messages.map((m) => {
          const mine = m.sender === 'agent';
          return (
            <MessageBubble
              key={m.id}
              side={mine ? 'end' : 'start'}
              author={mine ? undefined : m.author}
              time={m.timestamp}
              status={mine ? <ReceiptTick receipt={m.receipt} /> : undefined}
              statusLabel={mine ? RECEIPT_LABEL[m.receipt ?? 'delivered'] : undefined}
              attachments={m.attachments?.map((a) => ({ id: a.id, name: a.name, type: a.type }))}
            >
              {m.text}
            </MessageBubble>
          );
        })}
        {typing ? (
          <div className="self-start rounded-large border border-stroke-1 bg-background-2 px-m py-s">
            <TypingIndicator label={`${conversation.name} is typing`} />
          </div>
        ) : null}
      </MessageThread>

      <div className="shrink-0 border-t border-stroke-1 p-s">
        <Composer
          label={`Message ${conversation.name}`}
          placeholder={`Message ${conversation.name}...`}
          value={draft}
          onValueChange={onDraftChange}
          onSubmit={submit}
          sendLabel="Send message"
          sendIcon={<Send size={16} aria-hidden />}
          attachLabel="Attach a file"
          attachIcon={<Paperclip size={16} aria-hidden />}
          onFilesAdded={(files) =>
            setPending((prev) => [
              ...prev,
              ...Array.from(files).map((f) => ({
                id: `${f.name}-${f.size}-${prev.length}`,
                name: f.name,
                size: f.size,
                type: f.type,
              })),
            ])
          }
          attachments={pending.map((a) => ({ id: a.id, name: a.name, type: a.type }))}
          onRemoveAttachment={(id) => setPending((prev) => prev.filter((a) => a.id !== id))}
          removeAttachmentLabel={(file) => `Remove ${file.name}`}
          removeAttachmentIcon={<X size={12} aria-hidden />}
          suggestions={conversation.quickReplies}
          suggestionsLabel="Quick replies"
          onSuggestionSelect={onDraftChange}
        />
      </div>
    </section>
  );
}
