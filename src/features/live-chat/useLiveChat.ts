import { useCallback, useEffect, useRef, useState } from 'react';
import { MOCK_CONVERSATIONS, SIMULATED_VISITOR } from './mock.ts';
import type { Attachment, ChatNote, Conversation, Message } from './types.ts';

export const REPLY_TYPING_AFTER_MS = 900;
export const REPLY_AFTER_MS = 2400;

const clock = () =>
  new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }).toLowerCase();
const uid = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

/**
 * The live chat's state. The chat dashboard fills this from a Centrifugo connection; here it is mock data, with a
 * simulated visitor who types and writes after a few seconds, and an auto-reply after the agent answers.
 */
export function useLiveChat() {
  const [conversations, setConversations] = useState<Conversation[]>(MOCK_CONVERSATIONS);
  const [selectedId, setSelectedId] = useState(MOCK_CONVERSATIONS[0]!.id);
  const [typing, setTyping] = useState<Record<string, boolean>>({});
  const selectedRef = useRef(selectedId);
  useEffect(() => {
    selectedRef.current = selectedId;
  }, [selectedId]);
  const timers = useRef<number[]>([]);

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((id) => window.clearTimeout(id));
  }, []);

  const receive = useCallback((conversationId: string, text: string) => {
    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== conversationId) return c;
        const message: Message = {
          id: uid('in'),
          sender: 'visitor',
          author: c.name,
          text,
          timestamp: clock(),
        };
        return {
          ...c,
          messages: [...c.messages, message],
          unread: selectedRef.current === c.id ? 0 : c.unread + 1,
        };
      }),
    );
  }, []);

  useEffect(() => {
    const { conversationId, typingAfterMs, messageAfterMs, text } = SIMULATED_VISITOR;
    later(() => setTyping((t) => ({ ...t, [conversationId]: true })), typingAfterMs);
    later(() => {
      setTyping((t) => ({ ...t, [conversationId]: false }));
      receive(conversationId, text);
    }, messageAfterMs);
  }, [later, receive]);

  const select = useCallback((id: string) => {
    setSelectedId(id);
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, unread: 0 } : c)));
  }, []);

  const send = useCallback(
    (text: string, attachments?: Attachment[]) => {
      const id = selectedRef.current;
      const body = text.trim();
      if (!body && !attachments?.length) return;
      const message: Message = {
        id: uid('out'),
        sender: 'agent',
        author: 'You',
        text: body,
        timestamp: clock(),
        attachments: attachments?.length ? attachments : undefined,
      };
      setConversations((prev) =>
        prev.map((c) => (c.id === id ? { ...c, messages: [...c.messages, message] } : c)),
      );
      const target = conversations.find((c) => c.id === id);
      if (target?.status !== 'online') return;
      const reply = target.autoReplies[target.messages.length % target.autoReplies.length] ?? '';
      later(() => setTyping((t) => ({ ...t, [id]: true })), REPLY_TYPING_AFTER_MS);
      later(() => {
        setTyping((t) => ({ ...t, [id]: false }));
        receive(id, reply);
      }, REPLY_AFTER_MS);
    },
    [conversations, later, receive],
  );

  const addNote = useCallback((conversationId: string, text: string) => {
    const note: ChatNote = { id: uid('note'), author: 'You', text: text.trim(), createdAt: 'Just now' };
    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId ? { ...c, notes: [note, ...c.notes] } : c)),
    );
  }, []);

  const resolve = useCallback(
    (conversationId: string) => {
      const rest = conversations.filter((c) => c.id !== conversationId);
      setConversations(rest);
      setSelectedId((current) => (current === conversationId ? (rest[0]?.id ?? '') : current));
    },
    [conversations],
  );

  return { conversations, selectedId, typing, select, send, addNote, resolve };
}
