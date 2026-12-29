import { useState, type FormEvent } from 'react';
import {
  Avatar,
  Button,
  Card,
  DetailsList,
  DetailsRow,
  Input,
  MenuButton,
  MessageBubble,
  MessageThread,
  Popover,
  Tag,
} from '@brewflocktechnologies-ui/react-components';
import { CheckCheck, ChevronDown, ChevronUp, MoreHorizontal, Plus, X } from 'lucide-react';
import { closedText, tagTone } from './archives.ts';
import type { ArchivedChat, ChatMessage } from './types.ts';

interface Props {
  readonly chat: ArchivedChat;
  readonly onNavigate: (id: string) => void;
  readonly onAddTag: (chatId: string, tag: string) => void;
  readonly onRemoveTag: (chatId: string, tag: string) => void;
  /** Live (platform-core) mode: tags are not stored by core, so they are not offered. */
  readonly live?: boolean;
  readonly onRetry?: (chatId: string) => void;
}

function Message({ message }: Readonly<{ message: ChatMessage }>) {
  if (message.type === 'system-closed') {
    return (
      <p className="m-0 self-center rounded-circular border border-stroke-2 bg-background-2 px-m py-xxs text-foreground-3">
        {closedText(message.text, message.timestamp)}
      </p>
    );
  }
  if (message.type === 'pre-chat-form' && message.formData) {
    return (
      <div className="flex items-start gap-s">
        <Avatar name={message.author} size="small" decorative />
        <Card title="Pre-chat form" headingLevel={3} className="w-full max-w-3xl">
          <DetailsList>
            {Object.entries(message.formData).map(([key, value]) => (
              <DetailsRow key={key} label={key.charAt(0).toUpperCase() + key.slice(1)} value={value} />
            ))}
          </DetailsList>
        </Card>
      </div>
    );
  }
  const mine = message.sender === 'agent';
  return (
    <div
      className={
        mine ? 'flex min-w-0 items-end justify-end gap-s' : 'flex min-w-0 items-end justify-start gap-s'
      }
    >
      {mine ? null : <Avatar name={message.author} size="small" decorative />}
      <MessageBubble
        className="min-w-0 flex-1"
        side={mine ? 'end' : 'start'}
        author={message.author}
        time={message.timestamp}
        status={mine ? <CheckCheck size={12} aria-hidden /> : undefined}
        statusLabel={mine ? 'Delivered' : undefined}
      >
        {message.text}
      </MessageBubble>
      {mine ? <Avatar name={message.author} size="small" decorative /> : null}
    </div>
  );
}

export function ArchivesTranscript({ chat, onNavigate, onAddTag, onRemoveTag, live, onRetry }: Props) {
  const [newTag, setNewTag] = useState('');
  const [tagOpen, setTagOpen] = useState(false);

  function addTag(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const tag = newTag.trim();
    if (!tag || chat.tags.includes(tag)) return;
    onAddTag(chat.id, tag);
    setNewTag('');
    setTagOpen(false);
  }

  return (
    <section aria-label="Transcript" className="flex min-w-0 flex-1 flex-col overflow-hidden">
      <header className="flex h-14 shrink-0 items-center justify-between gap-s border-b border-stroke-1 px-m">
        <div className="min-w-0">
          <h2 className="m-0 truncate text-300 font-semibold text-foreground-1">{chat.customerName}</h2>
          <p className="m-0 truncate text-200 text-foreground-3">{chat.timestamp}</p>
        </div>
        <MenuButton
          variant="ghost"
          aria-label="More conversation actions"
          trigger={<MoreHorizontal size={16} aria-hidden />}
          align="end"
          items={[{ id: 'print', label: 'Print Transcript', onSelect: () => window.print() }]}
        />
      </header>

      <MessageThread label={`Transcript with ${chat.customerName}`} scrollKey={chat.id} announcement="">
        <>
          {chat.previousChatId ? (
            <div className="flex justify-center">
              <Button
                size="small"
                icon={<ChevronUp size={14} aria-hidden />}
                onClick={() => onNavigate(chat.previousChatId!)}
              >
                Previous chat with this customer
              </Button>
            </div>
          ) : null}
          <p className="m-0 self-center rounded-circular border border-stroke-2 bg-background-2 px-m py-xxs text-foreground-3">
            {chat.timestamp}
          </p>
          {chat.transcript?.state === 'loading' || chat.transcript?.state === 'idle' ? (
            <p className="m-0 self-center text-foreground-3">Loading the transcript…</p>
          ) : chat.transcript?.state === 'error' ? (
            <div role="alert" className="flex flex-col items-center gap-s text-danger-foreground">
              <p className="m-0">{chat.transcript.error}</p>
              <Button size="small" onClick={() => onRetry?.(chat.id)}>
                Retry
              </Button>
            </div>
          ) : (
            chat.messages.map((message) => <Message key={message.id} message={message} />)
          )}
          {chat.nextChatId ? (
            <div className="flex justify-center">
              <Button
                size="small"
                icon={<ChevronDown size={14} aria-hidden />}
                onClick={() => onNavigate(chat.nextChatId!)}
              >
                Next chat with this customer
              </Button>
            </div>
          ) : null}
        </>
      </MessageThread>

      {live ? null : (
        <footer className="flex shrink-0 flex-wrap items-center gap-xs border-t border-stroke-1 bg-background-2 px-m py-s">
          <Popover
            open={tagOpen}
            onOpenChange={setTagOpen}
            aria-label="Add tag"
            side="top"
            trigger={
              <Button size="small" variant="ghost" icon={<Plus size={14} aria-hidden />}>
                Add tag
              </Button>
            }
          >
            <form onSubmit={addTag} className="flex flex-col gap-s p-s">
              <Input
                label="New tag"
                placeholder="e.g. priority, complaint"
                value={newTag}
                onChange={(event) => setNewTag(event.target.value)}
              />
              <div className="flex justify-end gap-xs">
                <Button size="small" variant="ghost" type="button" onClick={() => setTagOpen(false)}>
                  Cancel
                </Button>
                <Button size="small" variant="primary" type="submit" disabled={!newTag.trim()}>
                  Add
                </Button>
              </div>
            </form>
          </Popover>
          {chat.tags.map((tag) => (
            <Tag
              key={tag}
              tone={tagTone(tag)}
              onRemove={() => onRemoveTag(chat.id, tag)}
              removeLabel={`Remove tag ${tag}`}
              removeIcon={<X size={12} aria-hidden />}
            >
              {tag}
            </Tag>
          ))}
        </footer>
      )}
    </section>
  );
}
