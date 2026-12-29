// Dev only: closed conversations from platform-core shown in the archive's own shape. What core does not store
// (visitor email, location, technology, pre-chat form, tags) is "-" or absent: nothing here is made up.
import type { CoreConversation, CoreMessage } from '../live-chat/core/api.ts';
import type { ArchivedChat, ChatMessage } from './types.ts';

export const NOT_STORED = '-';

const CLOSED_BY: Record<string, string> = {
  CUSTOMER_CLOSED: 'visitor',
  AGENT_CLOSED: 'agent',
  SUPERVISOR_CLOSED: 'supervisor',
};

/** `15 Feb 2024` */
export const dayText = (iso: string | undefined): string => {
  const at = iso ? new Date(iso) : undefined;
  if (!at || Number.isNaN(at.getTime())) return NOT_STORED;
  const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', options).format(at);
  return `${part({ day: 'numeric' })} ${part({ month: 'short' })} ${part({ year: 'numeric' })}`;
};

/** `04:12 pm` */
export const clockText = (iso: string | undefined): string => {
  const at = iso ? new Date(iso) : undefined;
  if (!at || Number.isNaN(at.getTime())) return NOT_STORED;
  return new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
    .format(at)
    .toLowerCase();
};

/** `Thu 02/15/2024 04:12 pm` */
export const stampText = (iso: string | undefined): string => {
  const at = iso ? new Date(iso) : undefined;
  if (!at || Number.isNaN(at.getTime())) return NOT_STORED;
  const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', options).format(at);
  const date = `${part({ month: '2-digit' })}/${part({ day: '2-digit' })}/${part({ year: 'numeric' })}`;
  return `${part({ weekday: 'short' })} ${date} ${clockText(iso)}`;
};

/** `5 min`, `1 h 20 min`, `40 s` between two ISO times. */
export function spanText(from: string | undefined, to: string | undefined): string {
  const ms = from && to ? Date.parse(to) - Date.parse(from) : Number.NaN;
  if (!(ms >= 0)) return NOT_STORED;
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return `${Math.max(1, Math.round(ms / 1000))} s`;
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

const initialsOf = (name: string) => name.trim().charAt(0).toUpperCase() || 'V';

/** Who closed it, for the line under the last message. */
export const closedBy = (reason: string | undefined): string => (reason && CLOSED_BY[reason]) || 'someone';

function toMessages(meta: CoreConversation, list: readonly CoreMessage[], customer: string): ChatMessage[] {
  const messages: ChatMessage[] = list.map((m) =>
    m.senderType === 'CUSTOMER'
      ? {
          id: `m${m.seq}`,
          sender: 'visitor',
          author: customer,
          initials: initialsOf(customer),
          text: m.body,
          timestamp: clockText(m.createdAt),
          type: 'text',
        }
      : {
          id: `m${m.seq}`,
          sender: 'agent',
          author: 'Agent',
          text: m.body,
          timestamp: clockText(m.createdAt),
          type: 'text',
        },
  );
  const time = clockText(meta.closedAt ?? meta.lastMessageAt);
  messages.push({
    id: 'closed',
    sender: 'system',
    author: 'System',
    timestamp: time,
    type: 'system-closed',
    text: `Archived - closed by ${closedBy(meta.closeReason)} • ${time}`,
  });
  return messages;
}

/** How far a conversation's transcript has got: not asked yet, being read, read, or failed. */
export type TranscriptState = 'idle' | 'loading' | 'ready' | 'error';

export interface Transcript {
  state: TranscriptState;
  messages: readonly CoreMessage[];
  error?: string;
}

/**
 * One closed conversation as an archive row. `others` (the other conversations loaded so far) only feeds the
 * previous / next links between chats of the same visitor, so those links never point at a chat that is not loaded.
 */
export function toArchivedChat(
  meta: CoreConversation,
  transcript: Transcript,
  others: readonly CoreConversation[],
): ArchivedChat {
  const name = meta.customer?.displayName || 'Visitor';
  const when = meta.closedAt ?? meta.lastMessageAt ?? meta.createdAt;
  const contact = meta.customer?.contactId;
  const sameVisitor = contact
    ? others
        .filter((c) => c.customer?.contactId === contact)
        .toSorted(
          (a, b) => Date.parse(a.closedAt ?? a.createdAt ?? '') - Date.parse(b.closedAt ?? b.createdAt ?? ''),
        )
    : [];
  const at = sameVisitor.findIndex((c) => c.id === meta.id);
  return {
    id: meta.id,
    customerName: name,
    date: dayText(when),
    timestamp: stampText(when),
    agent: meta.assignedAgentUserId ? meta.assignedAgentUserId.slice(0, 8) : NOT_STORED,
    snippet: meta.subject || `Closed by ${closedBy(meta.closeReason)}`,
    messageCount: meta.lastMessageSeq ?? transcript.messages.length,
    tags: [],
    customer: {
      id: contact ?? NOT_STORED,
      name,
      email: NOT_STORED,
      initials: initialsOf(name),
      localTime: NOT_STORED,
      location: NOT_STORED,
      allChatsCount: Math.max(1, sameVisitor.length),
    },
    chatInfo: {
      chatId: meta.id,
      chattingTime: spanText(meta.createdAt, meta.closedAt ?? meta.lastMessageAt),
      startedAt: stampText(meta.createdAt),
      startedUrl: NOT_STORED,
      group: NOT_STORED,
    },
    preChatForm: {},
    technology: { ipAddress: NOT_STORED, os: NOT_STORED, browser: NOT_STORED, device: NOT_STORED },
    messages: toMessages(meta, transcript.messages, name),
    transcript: { state: transcript.state, error: transcript.error },
    closedAtMs: Date.parse(when ?? '') || 0,
    previousChatId: at > 0 ? sameVisitor[at - 1]?.id : undefined,
    nextChatId: at >= 0 && at < sameVisitor.length - 1 ? sameVisitor[at + 1]?.id : undefined,
  };
}
