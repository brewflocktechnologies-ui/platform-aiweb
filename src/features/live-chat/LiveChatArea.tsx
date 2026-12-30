import { Fragment, useState } from 'react';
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
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  MoreHorizontal,
  Paperclip,
  Phone,
  Send,
  Video,
  X,
} from 'lucide-react';
import { RECEIPT_LABEL, ReceiptTick } from './ReceiptTick.tsx';
import type { Attachment, Conversation } from './types.ts';

interface Props {
  readonly conversation: Conversation;
  readonly typing: boolean;
  readonly draft: string;
  readonly onDraftChange: (value: string) => void;
  readonly onSend: (text: string, attachments?: Attachment[]) => void;
  readonly onResolve: () => void;
  /** Back to the list on a narrow screen, where the list and the conversation take turns. */
  readonly onBack?: () => void;
  /** Below the large breakpoint, hide this pane (the list shows instead). */
  readonly narrowHidden?: boolean;
  readonly onRetry?: (messageId: string) => void;
  readonly onDiscard?: (messageId: string) => void;
  /** False: files cannot be sent from this chat, so picking one says so instead of queuing it. */
  readonly canAttach?: boolean;
}

export function LiveChatArea({
  conversation,
  typing,
  draft,
  onDraftChange,
  onSend,
  onResolve,
  onBack,
  narrowHidden = false,
  onRetry,
  onDiscard,
  canAttach = true,
}: Props) {
  const toast = useToast();
  const [pending, setPending] = useState<Attachment[]>([]);
  // Screen readers hear a visitor's new message as it arrives (not the ones already there when a chat is opened)
  const newest = conversation.messages.at(-1);
  const [seen, setSeen] = useState({ chat: conversation.id, message: newest?.id });
  const [arrived, setArrived] = useState('');
  if (seen.chat !== conversation.id || seen.message !== newest?.id) {
    setSeen({ chat: conversation.id, message: newest?.id });
    setArrived(
      seen.chat === conversation.id && newest?.sender === 'visitor'
        ? `${conversation.name}: ${newest.text}`
        : '',
    );
  }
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
      className={`${narrowHidden ? 'hidden' : 'flex'} min-w-0 flex-1 flex-col overflow-hidden lg:flex`}
    >
      <header className="flex h-14 shrink-0 items-center justify-between gap-s border-b border-stroke-1 px-m">
        <div className="flex min-w-0 items-center gap-s">
          {onBack ? (
            <Button
              variant="ghost"
              className="lg:hidden"
              aria-label="Back to chats"
              icon={<ArrowLeft size={16} aria-hidden />}
              onClick={onBack}
            />
          ) : null}
          <Avatar name={conversation.name} presence={conversation.status} />
          <div className="min-w-0">
            <h2 className="m-0 truncate text-300 font-semibold text-foreground-1">{conversation.name}</h2>
            <p className="m-0 truncate text-200 text-foreground-3">{status}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-xxs">
          <Button
            variant="ghost"
            className="max-lg:hidden"
            aria-label="Start audio call"
            icon={<Phone size={16} aria-hidden />}
            onClick={notConnected('Calling')}
          />
          <Button
            variant="ghost"
            className="max-lg:hidden"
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
        announcement={typing ? `${conversation.name} is typing` : arrived}
      >
        {conversation.messages.length === 0 ? (
          <p className="m-0 self-center text-foreground-3">
            No messages yet. Say hello to {conversation.name}.
          </p>
        ) : null}
        {conversation.messages.map((m) => {
          const mine = m.sender === 'agent';
          const failed = m.delivery === 'failed';
          const tick = m.delivery ? (
            failed ? (
              <AlertCircle size={12} aria-hidden />
            ) : (
              <Clock size={12} aria-hidden />
            )
          ) : (
            <ReceiptTick receipt={m.receipt} />
          );
          const label = m.delivery
            ? failed
              ? 'Not sent'
              : 'Sending'
            : RECEIPT_LABEL[m.receipt ?? 'delivered'];
          return (
            <Fragment key={m.id}>
              <MessageBubble
                side={mine ? 'end' : 'start'}
                author={mine ? undefined : m.author}
                time={m.timestamp}
                status={mine ? tick : undefined}
                statusLabel={mine ? label : undefined}
                attachments={m.attachments?.map((a) => ({ id: a.id, name: a.name, type: a.type }))}
              >
                {m.text}
              </MessageBubble>
              {failed ? (
                <div role="alert" className="flex flex-col items-end gap-xs self-end">
                  <span className="text-200 text-danger-foreground">{m.error ?? 'Not sent.'}</span>
                  <div className="flex gap-xs">
                    <Button type="button" size="small" onClick={() => onRetry?.(m.id)}>
                      Retry
                    </Button>
                    <Button type="button" size="small" variant="subtle" onClick={() => onDiscard?.(m.id)}>
                      Discard
                    </Button>
                  </div>
                </div>
              ) : null}
            </Fragment>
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
          onFilesAdded={(files) => {
            if (!canAttach) {
              toast.show({ title: 'Files cannot be sent in the live chat yet', tone: 'info' });
              return;
            }
            setPending((prev) => [
              ...prev,
              ...Array.from(files).map((f) => ({
                id: `${f.name}-${f.size}-${prev.length}`,
                name: f.name,
                size: f.size,
                type: f.type,
              })),
            ]);
          }}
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
