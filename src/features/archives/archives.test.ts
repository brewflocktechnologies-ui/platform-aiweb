import { describe, expect, it } from 'vitest';
import { closedText, filterChats, tagTone } from './archives.ts';
import { MOCK_ARCHIVED_CHATS } from './mock.ts';
import type { ArchivedChat } from './types.ts';

const ids = (list: readonly { id: string }[]) => list.map((c) => c.id);

describe('archives', () => {
  it('tones: lead is warning, everything else info', () => {
    expect(tagTone('lead')).toBe('warning');
    expect(tagTone('other')).toBe('info');
  });

  it('closedText prefers the given text', () => {
    expect(closedText('Bye', '10:00')).toBe('Bye');
    expect(closedText(undefined, '10:00')).toBe('Archived - closed by agent • 10:00');
  });

  it('sorts newest first by id, or oldest first', () => {
    expect(ids(filterChats(MOCK_ARCHIVED_CHATS, '', null, 'newest'))).toEqual([
      'chat-6',
      'chat-5',
      'chat-4',
      'chat-3',
      'chat-2',
      'chat-1',
    ]);
    expect(ids(filterChats(MOCK_ARCHIVED_CHATS, '  ', null, 'oldest'))[0]).toBe('chat-1');
  });

  it('searches customer, snippet, agent, date and tags, case-insensitively', () => {
    const c = MOCK_ARCHIVED_CHATS[4]!;
    expect(ids(filterChats(MOCK_ARCHIVED_CHATS, c.customerName.toUpperCase(), null, 'newest'))).toContain(
      c.id,
    );
    expect(ids(filterChats(MOCK_ARCHIVED_CHATS, c.snippet.slice(0, 8), null, 'newest'))).toContain(c.id);
    expect(ids(filterChats(MOCK_ARCHIVED_CHATS, c.agent, null, 'newest'))).toContain(c.id);
    expect(ids(filterChats(MOCK_ARCHIVED_CHATS, c.date, null, 'newest'))).toContain(c.id);
    expect(ids(filterChats(MOCK_ARCHIVED_CHATS, 'BOTENGINE', null, 'newest'))).toEqual(['chat-5']);
    expect(filterChats(MOCK_ARCHIVED_CHATS, 'zzz-nothing', null, 'newest')).toEqual([]);
  });

  it('keeps only chats with the chosen tag, combined with search', () => {
    expect(ids(filterChats(MOCK_ARCHIVED_CHATS, '', 'lead', 'newest'))).toEqual(['chat-6', 'chat-5']);
    expect(ids(filterChats(MOCK_ARCHIVED_CHATS, 'botengine', 'lead', 'oldest'))).toEqual(['chat-5']);
    expect(filterChats(MOCK_ARCHIVED_CHATS, 'unnamed', 'lead', 'newest')).toEqual([]);
  });

  describe('sorting live chats by their closing time', () => {
    const live = (id: string, closedAtMs?: number): ArchivedChat => ({
      ...MOCK_ARCHIVED_CHATS[0]!,
      id,
      closedAtMs,
    });
    // the ids are in the opposite order of the times, so only the time can give this order
    const chats = [live('a', 300), live('b', 100), live('c', 200)];

    it('puts the latest closed first, or last for oldest', () => {
      expect(ids(filterChats(chats, '', null, 'newest'))).toEqual(['a', 'c', 'b']);
      expect(ids(filterChats(chats, '', null, 'oldest'))).toEqual(['b', 'c', 'a']);
    });

    it('falls back to the id when a chat has no closing time', () => {
      const mixed = [live('a', 300), live('b'), live('c', 200)];
      expect(ids(filterChats(mixed, '', null, 'newest'))).toEqual(['c', 'b', 'a']);
    });
  });
});
