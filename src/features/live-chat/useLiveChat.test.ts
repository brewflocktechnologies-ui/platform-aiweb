import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MOCK_CONVERSATIONS, SIMULATED_VISITOR } from './mock.ts';
import { REPLY_AFTER_MS, REPLY_TYPING_AFTER_MS, useLiveChat } from './useLiveChat.ts';

const conv = (r: { current: ReturnType<typeof useLiveChat> }, id: string) =>
  r.current.conversations.find((c) => c.id === id)!;

describe('useLiveChat (mock)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('starts on the first conversation with every mock chat', () => {
    const { result } = renderHook(() => useLiveChat());
    expect(result.current.selectedId).toBe(MOCK_CONVERSATIONS[0]!.id);
    expect(result.current.conversations).toHaveLength(MOCK_CONVERSATIONS.length);
    expect(result.current.typing).toEqual({});
  });

  it('simulates the visitor typing and then writing, counting it as unread when not open', () => {
    const { result } = renderHook(() => useLiveChat());
    const id = SIMULATED_VISITOR.conversationId;
    const before = conv(result, id);
    act(() => void vi.advanceTimersByTime(SIMULATED_VISITOR.typingAfterMs));
    expect(result.current.typing[id]).toBe(true);
    act(() => void vi.advanceTimersByTime(SIMULATED_VISITOR.messageAfterMs));
    expect(result.current.typing[id]).toBe(false);
    const after = conv(result, id);
    expect(after.messages).toHaveLength(before.messages.length + 1);
    expect(after.messages.at(-1)).toMatchObject({ sender: 'visitor', text: SIMULATED_VISITOR.text });
    expect(after.unread).toBe(before.unread + 1);
    // other chats are untouched
    expect(conv(result, 'live-2').messages).toHaveLength(MOCK_CONVERSATIONS[1]!.messages.length);
  });

  it('does not add unread to the chat that is open', () => {
    const { result } = renderHook(() => useLiveChat());
    act(() => result.current.select(SIMULATED_VISITOR.conversationId));
    act(() => void vi.advanceTimersByTime(SIMULATED_VISITOR.messageAfterMs));
    expect(conv(result, SIMULATED_VISITOR.conversationId).unread).toBe(0);
  });

  it('select clears unread', () => {
    const { result } = renderHook(() => useLiveChat());
    expect(conv(result, 'live-1').unread).toBe(2);
    act(() => result.current.select('live-1'));
    expect(conv(result, 'live-1').unread).toBe(0);
    expect(conv(result, 'live-4').unread).toBe(1);
  });

  it('sends a trimmed message and an online visitor types and auto-replies', () => {
    const { result } = renderHook(() => useLiveChat());
    const n = conv(result, 'live-1').messages.length;
    act(() => result.current.send('  hello  '));
    expect(conv(result, 'live-1').messages.at(-1)).toMatchObject({
      sender: 'agent',
      author: 'You',
      text: 'hello',
      attachments: undefined,
    });
    act(() => void vi.advanceTimersByTime(REPLY_TYPING_AFTER_MS));
    expect(result.current.typing['live-1']).toBe(true);
    act(() => void vi.advanceTimersByTime(REPLY_AFTER_MS));
    expect(result.current.typing['live-1']).toBe(false);
    const msgs = conv(result, 'live-1').messages;
    expect(msgs).toHaveLength(n + 2);
    expect(msgs.at(-1)?.sender).toBe('visitor');
  });

  it('sends attachments without text, and ignores an empty message', () => {
    const { result } = renderHook(() => useLiveChat());
    const n = conv(result, 'live-1').messages.length;
    act(() => result.current.send('   '));
    act(() => result.current.send('  ', []));
    expect(conv(result, 'live-1').messages).toHaveLength(n);
    const file = { id: 'f', name: 'a.png', size: 1, type: 'image/png' };
    act(() => result.current.send('', [file]));
    expect(conv(result, 'live-1').messages.at(-1)).toMatchObject({ text: '', attachments: [file] });
  });

  it('does not auto-reply for an offline visitor', () => {
    const { result } = renderHook(() => useLiveChat());
    act(() => result.current.select('live-5'));
    act(() => result.current.send('hi'));
    const n = conv(result, 'live-5').messages.length;
    act(() => void vi.advanceTimersByTime(REPLY_AFTER_MS + 1000));
    expect(conv(result, 'live-5').messages).toHaveLength(n);
    expect(result.current.typing['live-5']).toBeUndefined();
  });

  it('adds a note first', () => {
    const { result } = renderHook(() => useLiveChat());
    act(() => result.current.addNote('live-1', '  call back '));
    expect(conv(result, 'live-1').notes[0]).toMatchObject({
      author: 'You',
      text: 'call back',
      createdAt: 'Just now',
    });
    expect(conv(result, 'live-2').notes).toEqual(MOCK_CONVERSATIONS[1]!.notes);
  });

  it('resolve removes the chat and moves selection only if it was the open one', () => {
    const { result } = renderHook(() => useLiveChat());
    act(() => result.current.resolve('live-3'));
    expect(result.current.selectedId).toBe('live-1');
    expect(result.current.conversations.some((c) => c.id === 'live-3')).toBe(false);
    act(() => result.current.resolve('live-1'));
    expect(result.current.selectedId).toBe('live-2');
  });

  it('resolving the last chat leaves nothing selected', () => {
    const { result } = renderHook(() => useLiveChat());
    for (const c of MOCK_CONVERSATIONS) act(() => result.current.resolve(c.id));
    expect(result.current.conversations).toEqual([]);
    expect(result.current.selectedId).toBe('');
  });

  it('cancels its timers on unmount', () => {
    const { result, unmount } = renderHook(() => useLiveChat());
    unmount();
    act(() => void vi.advanceTimersByTime(SIMULATED_VISITOR.messageAfterMs + 5000));
    expect(result.current.typing).toEqual({});
  });
});
