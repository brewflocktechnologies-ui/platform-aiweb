import { describe, expect, it } from 'vitest';
import type { CoreConversation, CoreMessage } from '../live-chat/core/api.ts';
import {
  NOT_STORED,
  clockText,
  closedBy,
  dayText,
  spanText,
  stampText,
  toArchivedChat,
  type Transcript,
} from './coreArchive.ts';

const READY: Transcript = { state: 'ready', messages: [] };
const meta = (extra: Partial<CoreConversation> = {}): CoreConversation => ({
  id: 'c-1',
  lifecycle: 'CLOSED',
  customer: { contactId: 'p-1', displayName: 'Ada Lovelace' },
  subject: 'Where is my order?',
  createdAt: '2024-02-15T10:00:00Z',
  closedAt: '2024-02-15T10:05:00Z',
  lastMessageAt: '2024-02-15T10:04:00Z',
  lastMessageSeq: 7,
  closeReason: 'AGENT_CLOSED',
  assignedAgentUserId: 'abcdef12-0000-0000-0000-000000000000',
  ...extra,
});
const message = (seq: number, senderType: 'CUSTOMER' | 'AGENT', body: string): CoreMessage => ({
  seq,
  senderType,
  body,
  createdAt: '2024-02-15T10:01:00Z',
});

describe('formatters', () => {
  it('writes a day like 15 Feb 2024', () => {
    expect(dayText('2024-02-15T12:00:00Z')).toMatch(/^\d{1,2} Feb 2024$/);
  });

  it('writes a clock like 04:12 pm', () => {
    expect(clockText('2024-02-15T12:00:00Z')).toMatch(/^\d{2}:\d{2} (am|pm)$/);
  });

  it('writes a stamp like Thu 02/15/2024 04:12 pm', () => {
    expect(stampText('2024-02-15T12:00:00Z')).toMatch(
      /^[A-Z][a-z]{2} \d{2}\/\d{2}\/2024 \d{2}:\d{2} (am|pm)$/,
    );
  });

  it.each([dayText, clockText, stampText])('says not stored for a missing or invalid time', (fn) => {
    expect(fn(undefined)).toBe(NOT_STORED);
    expect(fn('')).toBe(NOT_STORED);
    expect(fn('not a date')).toBe(NOT_STORED);
  });

  it('writes the time between two moments', () => {
    const at = (s: string) => `2024-02-15T10:${s}Z`;
    expect(spanText(at('00:00'), at('00:40'))).toBe('40 s');
    expect(spanText(at('00:00'), at('00:00'))).toBe('1 s');
    expect(spanText(at('00:00'), at('05:00'))).toBe('5 min');
    expect(spanText('2024-02-15T10:00:00Z', '2024-02-15T11:20:00Z')).toBe('1 h 20 min');
  });

  it('says not stored when a moment is missing or the order is wrong', () => {
    expect(spanText(undefined, '2024-02-15T10:00:00Z')).toBe(NOT_STORED);
    expect(spanText('2024-02-15T10:00:00Z', undefined)).toBe(NOT_STORED);
    expect(spanText('2024-02-15T10:05:00Z', '2024-02-15T10:00:00Z')).toBe(NOT_STORED);
    expect(spanText('nope', '2024-02-15T10:00:00Z')).toBe(NOT_STORED);
  });

  it('names who closed a chat', () => {
    expect(closedBy('CUSTOMER_CLOSED')).toBe('visitor');
    expect(closedBy('AGENT_CLOSED')).toBe('agent');
    expect(closedBy('SUPERVISOR_CLOSED')).toBe('supervisor');
    expect(closedBy(undefined)).toBe('someone');
    expect(closedBy('SOMETHING_NEW')).toBe('someone');
  });
});

describe('toArchivedChat', () => {
  it('maps what core stores and shows "-" for what it does not', () => {
    const chat = toArchivedChat(meta(), READY, []);
    expect(chat).toMatchObject({
      id: 'c-1',
      customerName: 'Ada Lovelace',
      agent: 'abcdef12',
      snippet: 'Where is my order?',
      messageCount: 7,
      tags: [],
      preChatForm: {},
      customer: {
        id: 'p-1',
        name: 'Ada Lovelace',
        email: NOT_STORED,
        initials: 'A',
        localTime: NOT_STORED,
        location: NOT_STORED,
        allChatsCount: 1,
      },
      chatInfo: {
        chatId: 'c-1',
        chattingTime: '5 min',
        startedUrl: NOT_STORED,
        group: NOT_STORED,
      },
      technology: { ipAddress: NOT_STORED, os: NOT_STORED, browser: NOT_STORED, device: NOT_STORED },
      closedAtMs: Date.parse('2024-02-15T10:05:00Z'),
    });
    expect(chat.date).toBe(dayText('2024-02-15T10:05:00Z'));
    expect(chat.timestamp).toBe(stampText('2024-02-15T10:05:00Z'));
    expect(chat.chatInfo.startedAt).toBe(stampText('2024-02-15T10:00:00Z'));
  });

  it('counts the messages read when core gives no last sequence number', () => {
    const transcript: Transcript = {
      state: 'ready',
      messages: [message(1, 'CUSTOMER', 'a'), message(2, 'AGENT', 'b')],
    };
    expect(toArchivedChat(meta({ lastMessageSeq: undefined }), transcript, []).messageCount).toBe(2);
  });

  it('uses the subject for the snippet, else who closed it', () => {
    expect(toArchivedChat(meta({ subject: undefined }), READY, []).snippet).toBe('Closed by agent');
    expect(toArchivedChat(meta({ subject: '', closeReason: undefined }), READY, []).snippet).toBe(
      'Closed by someone',
    );
  });

  it('builds the thread from the transcript and ends it with the closing line', () => {
    const transcript: Transcript = {
      state: 'ready',
      messages: [message(1, 'CUSTOMER', 'Hi'), message(2, 'AGENT', 'Hello')],
    };
    const { messages } = toArchivedChat(meta(), transcript, []);
    expect(messages.map((m) => [m.id, m.sender, m.author, m.text])).toEqual([
      ['m1', 'visitor', 'Ada Lovelace', 'Hi'],
      ['m2', 'agent', 'Agent', 'Hello'],
      ['closed', 'system', 'System', `Archived - closed by agent • ${clockText('2024-02-15T10:05:00Z')}`],
    ]);
    expect(messages[0]).toMatchObject({ initials: 'A', type: 'text' });
    expect(messages.at(-1)).toMatchObject({ type: 'system-closed' });
  });

  it('ends an empty thread with the closing line only, timed from the last message when no close time', () => {
    const { messages } = toArchivedChat(meta({ closedAt: undefined }), READY, []);
    expect(messages).toHaveLength(1);
    expect(messages[0]!.text).toBe(`Archived - closed by agent • ${clockText('2024-02-15T10:04:00Z')}`);
  });

  it('passes the transcript state through', () => {
    expect(toArchivedChat(meta(), { state: 'loading', messages: [] }, []).transcript).toEqual({
      state: 'loading',
      error: undefined,
    });
    expect(toArchivedChat(meta(), { state: 'error', messages: [], error: 'Nope' }, []).transcript).toEqual({
      state: 'error',
      error: 'Nope',
    });
  });

  it('falls back for a missing name, agent and times', () => {
    const chat = toArchivedChat(
      { id: 'c-9', lifecycle: 'CLOSED', customer: { displayName: '  ' } },
      READY,
      [],
    );
    expect(chat.customerName).toBe('  ');
    expect(chat.customer.initials).toBe('V');
    expect(chat.customer.id).toBe(NOT_STORED);
    expect(chat.agent).toBe(NOT_STORED);
    expect(chat.date).toBe(NOT_STORED);
    expect(chat.closedAtMs).toBe(0);
    expect(chat.chatInfo.chattingTime).toBe(NOT_STORED);
    const nameless = toArchivedChat({ id: 'c-8', lifecycle: 'CLOSED' }, READY, []);
    expect(nameless.customerName).toBe('Visitor');
    expect(nameless.messageCount).toBe(0);
  });

  it('falls back from the close time to the last message, then to the creation time', () => {
    const base = { id: 'c-2', lifecycle: 'CLOSED' as const };
    expect(toArchivedChat({ ...base, lastMessageAt: '2024-03-01T12:00:00Z' }, READY, []).closedAtMs).toBe(
      Date.parse('2024-03-01T12:00:00Z'),
    );
    expect(toArchivedChat({ ...base, createdAt: '2024-03-02T12:00:00Z' }, READY, []).closedAtMs).toBe(
      Date.parse('2024-03-02T12:00:00Z'),
    );
  });

  describe("the visitor's other chats", () => {
    const at = (id: string, closedAt: string | undefined, extra: Partial<CoreConversation> = {}) =>
      meta({ id, closedAt, createdAt: closedAt, ...extra });
    const a = at('a', '2024-01-01T10:00:00Z');
    const b = at('b', '2024-01-02T10:00:00Z');
    const c = at('c', '2024-01-03T10:00:00Z');
    const other = at('x', '2024-01-02T12:00:00Z', { customer: { contactId: 'p-2' } });
    const all = [c, other, a, b];

    it('links previous and next only among the loaded chats of the same visitor', () => {
      expect(toArchivedChat(b, READY, all)).toMatchObject({
        previousChatId: 'a',
        nextChatId: 'c',
        customer: { allChatsCount: 3 },
      });
      const first = toArchivedChat(a, READY, all);
      expect(first.previousChatId).toBeUndefined();
      expect(first.nextChatId).toBe('b');
      const last = toArchivedChat(c, READY, all);
      expect(last.previousChatId).toBe('b');
      expect(last.nextChatId).toBeUndefined();
    });

    it('has no links for a visitor with a single loaded chat, or without a contact id', () => {
      const single = toArchivedChat(other, READY, all);
      expect(single.previousChatId).toBeUndefined();
      expect(single.nextChatId).toBeUndefined();
      expect(single.customer.allChatsCount).toBe(1);
      const anonymous = at('n', '2024-01-05T10:00:00Z', { customer: { displayName: 'N' } });
      const result = toArchivedChat(anonymous, READY, [anonymous, a]);
      expect(result.previousChatId).toBeUndefined();
      expect(result.nextChatId).toBeUndefined();
    });

    it('is not confused by chats without times, and by a chat not in the list', () => {
      const undated = at('u', undefined, { createdAt: undefined });
      const noClose = at('v', undefined, { createdAt: '2024-01-04T10:00:00Z' });
      const result = toArchivedChat(a, READY, [a, undated, noClose]);
      expect(result.customer.allChatsCount).toBe(3);
      const stranger = toArchivedChat(at('s', '2024-01-06T10:00:00Z'), READY, [a, b]);
      expect(stranger.previousChatId).toBeUndefined();
      expect(stranger.nextChatId).toBeUndefined();
    });
  });
});
