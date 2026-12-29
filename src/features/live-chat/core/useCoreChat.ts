import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChatNote, Conversation, Message, Receipt } from '../types.ts';
import {
  CoreError,
  coreClient,
  coreErrorText,
  offerIsGone,
  TOKEN_EXPIRED,
  type CoreCall,
  type CoreAgent,
  type CoreConversation,
  type CoreMessage,
  type CoreMessagePage,
  type CoreOffer,
  type CoreRealtimeToken,
  type CoreSession,
} from './api.ts';
import { realtime, type RealtimeState } from './realtime.ts';

export const HEARTBEAT_MS = 15_000;
export const POLL_MS = 5_000;
/** A refresh that failed is tried again after this, doubling up to the longest wait. */
export const RETRY_MIN_MS = 2_000;
export const RETRY_MAX_MS = 30_000;
/** At most this many conversations have their messages fetched at the same time. */
const FETCH_AT_ONCE = 4;
/** A drop of the live connection is shown only if it lasts this long; a blip that heals by itself is not news. */
export const DROP_SHOWN_AFTER_MS = 3_000;
/** Core sends no typing events. */
const NOT_TYPING: Readonly<Record<string, boolean>> = {};

const QUICK = [
  'How can I help you today?',
  'Let me check that for you.',
  'Is there anything else I can assist with?',
];
const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }).toLowerCase();

/** Runs `fn` for every item, at most `size` at the same time. */
async function inBatches<T>(items: readonly T[], size: number, fn: (item: T) => Promise<void>) {
  const queue = [...items];
  const lane = async () => {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) await fn(item);
  };
  await Promise.all(Array.from({ length: Math.min(size, queue.length) }, lane));
}

/** What to show for a failure: core's words for a refusal, else the message. */
const describe = (e: unknown) =>
  e instanceof CoreError ? coreErrorText(e, e.message) : e instanceof Error ? e.message : String(e);

/** A message of the agent's on its way to core, or refused by it; it stays until core's copy arrives or the agent discards it. */
export interface Outgoing {
  /** Also the `clientMessageId`: core takes a repeat of it as the same message, so a retry cannot post twice. */
  readonly id: string;
  readonly conversationId: string;
  readonly text: string;
  readonly at: string;
  state: 'sending' | 'failed';
  error?: string;
  /** Core's number for it once accepted. */
  seq?: number;
}

/** Sent, delivered or read: where core says the visitor's cursors are for this message. */
export function receiptOf(meta: CoreConversation, seq: number): Receipt {
  if (seq <= (meta.peerLastReadSeq ?? 0)) return 'read';
  return seq <= (meta.peerLastDeliveredSeq ?? 0) ? 'delivered' : 'sent';
}

/** A core conversation and its messages as the dashboard's shapes. Nothing core does not send is invented: the visitor details are blank. */
export function toConversation(
  meta: CoreConversation,
  messages: CoreMessage[],
  unread: number,
  notes: ChatNote[],
  outgoing: readonly Outgoing[] = [],
): Conversation {
  const name = meta.customer?.displayName || 'Visitor';
  return {
    id: meta.id,
    name,
    title: meta.subject || 'No subject',
    status: 'online',
    unread,
    quickReplies: QUICK,
    autoReplies: [],
    visitor: {
      email: '-',
      location: '-',
      localTime: '-',
      ipAddress: '-',
      os: '-',
      browser: '-',
      device: '-',
      startedUrl: '-',
      chattingTime: '-',
      tags: [],
    },
    notes,
    messages: messages
      .map((m): Message => ({
        receipt: m.senderType === 'AGENT' ? receiptOf(meta, m.seq) : undefined,
        id: `m-${m.seq}`,
        sender: m.senderType === 'AGENT' ? 'agent' : 'visitor',
        author: m.senderType === 'AGENT' ? 'You' : name,
        text: m.body,
        timestamp: clock(m.createdAt),
      }))
      .concat(
        outgoing.map((o): Message => ({
          id: `out-${o.id}`,
          sender: 'agent',
          author: 'You',
          text: o.text,
          timestamp: clock(o.at),
          delivery: o.state,
          error: o.error,
        })),
      ),
  };
}

/**
 * The live chat's state from platform-core and Centrifugo (dev only): the conversations the signed-in agent has accepted,
 * their messages over REST, and a Centrifugo connection that says when to fetch again. A new chat arrives as an offer that
 * the agent accepts or declines; an offer taken by someone else, or that ran out, goes with a note.
 */
export function useCoreChat(session: CoreSession) {
  // A 401 on any call means the pasted access token ran out: remember it for this token, so the traffic that cannot
  // work stops and the screen can ask for a new token. A new token (a new session object) clears it by itself.
  const [expiredToken, setExpiredToken] = useState('');
  const expiredRef = useRef('');
  const expired = expiredToken === session.token;
  const call = useMemo<CoreCall>(() => {
    const client = coreClient(session);
    return async <T = unknown>(method: string, path: string, body?: unknown): Promise<T> => {
      try {
        return await client<T>(method, path, body);
      } catch (e) {
        if (e instanceof CoreError && e.status === 401) {
          expiredRef.current = session.token;
          setExpiredToken(session.token);
        }
        throw e;
      }
    };
  }, [session]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [state, setState] = useState<{ value: RealtimeState; why?: string }>({ value: 'connecting' });
  const [error, setError] = useState('');
  const [offers, setOffers] = useState<CoreOffer[]>([]);
  const [notice, setNotice] = useState('');
  const [status, setStatus] = useState('AVAILABLE');
  const known = useRef(new Map<string, CoreOffer>());
  /** Offers answered here (or refused as gone): a list fetched before the answer must not put them back on screen. */
  const answered = useRef(new Set<string>());
  const selectedRef = useRef('');
  const metas = useRef(new Map<string, CoreConversation>());
  const messages = useRef(new Map<string, Map<number, CoreMessage>>());
  const seen = useRef(new Map<string, number>());
  /** The highest seq told to core as received / read, per conversation (core's cursors only move forward). */
  const told = useRef(new Map<string, { delivered: number; read: number }>());
  const notes = useRef(new Map<string, ChatNote[]>());
  const outbox = useRef(new Map<string, Outgoing>());
  const running = useRef<Promise<void> | undefined>(undefined);
  const again = useRef(false);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const failures = useRef(0);
  const refreshRef = useRef<(() => Promise<void>) | undefined>(undefined);

  /** Tells core, so the visitor's ticks turn: what arrived is delivered; what is open on screen is read. */
  const tellCore = useCallback(
    (id: string, list: CoreMessage[]) => {
      const latest = list.reduce((top, m) => (m.senderType === 'CUSTOMER' ? Math.max(top, m.seq) : top), 0);
      const done = told.current.get(id) ?? { delivered: 0, read: 0 };
      told.current.set(id, done);
      const put = (kind: 'delivered' | 'read') => {
        const before = done[kind];
        done[kind] = latest;
        const body = kind === 'read' ? { lastReadSeq: latest } : { lastDeliveredSeq: latest };
        call('PUT', `/workspaces/${session.workspaceId}/conversations/${id}/${kind}-cursor`, body).catch(
          () => {
            done[kind] = before; // not told: try again on the next refresh
          },
        );
      };
      if (latest > done.delivered) put('delivered');
      if (id === selectedRef.current && document.visibilityState === 'visible' && latest > done.read)
        put('read');
    },
    [call, session.workspaceId],
  );

  const publish = useCallback(() => {
    if (!selectedRef.current) selectedRef.current = [...metas.current.keys()][0] ?? '';
    setSelectedId(selectedRef.current);
    setConversations(
      [...metas.current.values()].map((meta) => {
        const list = [...(messages.current.get(meta.id)?.values() ?? [])].sort((a, b) => a.seq - b.seq);
        const last = list.at(-1)?.seq ?? 0;
        if (meta.id === selectedRef.current) seen.current.set(meta.id, last);
        tellCore(meta.id, list);
        // What core now has is shown from core; the local copy goes
        const have = new Set(list.map((m) => m.seq));
        const outgoing = [...outbox.current.values()].filter((o) => o.conversationId === meta.id);
        for (const o of outgoing) if (o.seq !== undefined && have.has(o.seq)) outbox.current.delete(o.id);
        const unread = list.filter(
          (m) => m.senderType === 'CUSTOMER' && m.seq > (seen.current.get(meta.id) ?? 0),
        ).length;
        return toConversation(
          meta,
          list,
          unread,
          notes.current.get(meta.id) ?? [],
          outgoing.filter((o) => outbox.current.has(o.id)),
        );
      }),
    );
  }, [tellCore]);

  // Coming back to the tab reads what arrived while it was hidden
  useEffect(() => {
    const visible = () => document.visibilityState === 'visible' && publish();
    document.addEventListener('visibilitychange', visible);
    return () => document.removeEventListener('visibilitychange', visible);
  }, [publish]);

  const work = useCallback(async () => {
    const ws = `/workspaces/${session.workspaceId}`;
    // Core sets an agent AWAY after two offers in a row run out, and then sends no more offers
    setStatus((await call<CoreAgent>('GET', '/agents/me')).status);
    const fetched = (await call<{ items: CoreOffer[] }>('GET', '/agents/me/offers')).items;
    // Once core no longer lists an answered offer, it needs no remembering
    const fetchedIds = new Set(fetched.map((o) => o.id));
    for (const id of answered.current) if (!fetchedIds.has(id)) answered.current.delete(id);
    const listed = fetched.filter((o) => !answered.current.has(o.id));
    const ids = new Set(listed.map((o) => o.id));
    // An offer that left the list with its time up ran out; one that left earlier was answered here or by someone else
    for (const [id, offer] of known.current) {
      if (ids.has(id)) continue;
      known.current.delete(id);
      if (Date.parse(offer.offerExpiresAt) <= Date.now() + 2000) {
        setNotice(`The offer from ${offer.customerDisplayName || 'a visitor'} expired.`);
      }
    }
    for (const offer of listed) known.current.set(offer.id, offer);
    setOffers(listed);
    const mine = (await call<{ items: CoreConversation[] }>('GET', '/agents/me/conversations')).items.filter(
      (c) => c.lifecycle === 'OPEN',
    );
    // One conversation that cannot be read must not stop the others: it keeps what it had (or leaves, when it is
    // no longer ours) and is tried again, while the rest update at once.
    const gone = new Set<string>();
    let failed = 0;
    await inBatches(mine, FETCH_AT_ONCE, async (meta) => {
      const have = messages.current.get(meta.id) ?? new Map<number, CoreMessage>();
      messages.current.set(meta.id, have);
      try {
        let page: CoreMessagePage;
        do {
          const after = Math.max(0, ...have.keys());
          page = await call<CoreMessagePage>(
            'GET',
            `${ws}/conversations/${meta.id}/messages?afterSeq=${after}`,
          );
          for (const message of page.items) have.set(message.seq, message);
        } while (page.hasMore);
      } catch (e) {
        if (e instanceof CoreError && e.status === 401) throw e; // the whole session is gone
        if (e instanceof CoreError && (e.status === 403 || e.status === 404)) gone.add(meta.id);
        else failed++;
      }
    });
    metas.current = new Map(mine.filter((c) => !gone.has(c.id)).map((c) => [c.id, c]));
    if (selectedRef.current && !metas.current.has(selectedRef.current)) selectedRef.current = '';
    publish();
    return failed;
  }, [call, publish, session.workspaceId]);

  /** One run at a time; a call during a run causes one more run after it. */
  const refresh = useCallback(() => {
    again.current = true;
    running.current ??= (async () => {
      let retry = false;
      try {
        while (again.current) {
          again.current = false;
          const failed = await work();
          retry = failed > 0;
          if (retry) setError(`Could not update ${failed} chat${failed === 1 ? '' : 's'}. Retrying…`);
          else {
            setError('');
            failures.current = 0;
          }
        }
      } catch (e) {
        setError(describe(e));
        // An expired token cannot be mended by trying again; anything else may be
        retry = !(e instanceof CoreError && e.status === 401);
      } finally {
        running.current = undefined;
      }
      if (retry) {
        // The socket only says when something changed; if the fetch after it failed, nothing else would fetch again
        clearTimeout(retryTimer.current);
        const wait = Math.min(RETRY_MIN_MS * 2 ** failures.current++, RETRY_MAX_MS);
        retryTimer.current = setTimeout(() => void refreshRef.current?.(), wait);
      }
    })();
    return running.current;
  }, [work]);

  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    const tab = crypto.randomUUID();
    const dead = () => expiredRef.current === session.token;
    const heartbeat = () =>
      dead() ? undefined : call('PUT', `/agents/me/sessions/${tab}`).catch(() => undefined);
    let current: RealtimeState = 'connecting';
    let shown: RealtimeState = 'connecting';
    let drop: ReturnType<typeof setTimeout> | undefined;
    void (async () => {
      try {
        await call<CoreAgent>('PUT', '/agents/me/status', { status: 'AVAILABLE' });
        await heartbeat();
      } catch (e) {
        setError(describe(e));
      }
    })();
    const beat = setInterval(() => void heartbeat(), HEARTBEAT_MS);
    const poll = setInterval(() => {
      if (current !== 'live' && !dead()) void refresh();
    }, POLL_MS);
    const live = realtime({
      getToken: () => call<CoreRealtimeToken>('POST', '/agents/me/realtime/token'),
      onConnected: () => void refresh(),
      onEvent: () => void refresh(),
      onPing: () => void heartbeat(),
      onState: (value, why) => {
        current = value;
        // Core ended the session (or refused the token): only a new token helps
        if (value === 'revoked') {
          expiredRef.current = session.token;
          setExpiredToken(session.token);
        }
        clearTimeout(drop);
        const blip = shown === 'live' && (value === 'connecting' || value === 'disconnected');
        if (blip) {
          drop = setTimeout(() => {
            shown = value;
            setState({ value, why });
          }, DROP_SHOWN_AFTER_MS);
          return;
        }
        shown = value;
        setState({ value, why });
      },
    });
    void refresh();
    return () => {
      clearTimeout(drop);
      clearTimeout(retryTimer.current);
      clearInterval(beat);
      clearInterval(poll);
      live.stop();
      void call('DELETE', `/agents/me/sessions/${tab}`).catch(() => undefined);
    };
  }, [call, refresh, session.token]);

  const select = useCallback(
    (id: string) => {
      selectedRef.current = id;
      publish();
    },
    [publish],
  );

  /** Posts one outgoing message. It shows at once as sending; a refusal leaves it in the thread as not sent, to retry or discard. */
  const deliver = useCallback(
    (entry: Outgoing) => {
      entry.state = 'sending';
      entry.error = undefined;
      publish();
      return call<CoreMessage | null>(
        'POST',
        `/workspaces/${session.workspaceId}/conversations/${entry.conversationId}/messages`,
        { clientMessageId: entry.id, body: entry.text },
      )
        .then((message) => {
          if (typeof message?.seq === 'number') entry.seq = message.seq;
          else outbox.current.delete(entry.id);
          return true;
        })
        .catch((e: unknown) => {
          entry.state = 'failed';
          entry.error = coreErrorText(e, 'Could not send. Check the connection and try again.');
          return false;
        })
        .then((sent) => (sent ? refresh() : publish()));
    },
    [call, publish, refresh, session.workspaceId],
  );

  const send = useCallback(
    (text: string) => {
      const id = selectedRef.current;
      const body = text.trim();
      if (!id || !body) return;
      const entry: Outgoing = {
        id: crypto.randomUUID(),
        conversationId: id,
        text: body,
        at: new Date().toISOString(),
        state: 'sending',
      };
      outbox.current.set(entry.id, entry);
      void deliver(entry);
    },
    [deliver],
  );

  /** Sends a message that was not sent again, with the same id, so it cannot arrive twice. */
  const retry = useCallback(
    (messageId: string) => {
      const entry = outbox.current.get(messageId.replace(/^out-/, ''));
      if (entry?.state === 'failed') void deliver(entry);
    },
    [deliver],
  );

  const discard = useCallback(
    (messageId: string) => {
      const entry = outbox.current.get(messageId.replace(/^out-/, ''));
      if (entry?.state !== 'failed') return;
      outbox.current.delete(entry.id);
      publish();
    },
    [publish],
  );

  const answerOffer = useCallback(
    (offer: CoreOffer, accept: boolean) => {
      const ws = `/workspaces/${session.workspaceId}`;
      return call('POST', `${ws}/assignments/${offer.id}/${accept ? 'accept' : 'decline'}`)
        .then(() => {
          known.current.delete(offer.id);
          answered.current.add(offer.id);
          setOffers((all) => all.filter((o) => o.id !== offer.id));
          if (accept) selectedRef.current = offer.conversationId;
        })
        .catch((e: unknown) => {
          // Taken by another agent, expired or gone: it leaves the screen, with the reason
          if (offerIsGone(e)) {
            known.current.delete(offer.id);
            answered.current.add(offer.id);
            setOffers((all) => all.filter((o) => o.id !== offer.id));
          }
          setNotice(
            coreErrorText(e, accept ? 'Not accepted. Please try again.' : 'Not declined. Please try again.'),
          );
        })
        .then(() => refresh());
    },
    [call, refresh, session.workspaceId],
  );
  const acceptOffer = useCallback((offer: CoreOffer) => answerOffer(offer, true), [answerOffer]);
  const declineOffer = useCallback((offer: CoreOffer) => answerOffer(offer, false), [answerOffer]);
  const dismissNotice = useCallback(() => setNotice(''), []);
  const goAvailable = useCallback(
    () =>
      call('PUT', '/agents/me/status', { status: 'AVAILABLE' })
        .catch((e: unknown) => setNotice(coreErrorText(e, 'Could not set you available. Please try again.')))
        .then(() => refresh()),
    [call, refresh],
  );

  const addNote = useCallback(
    (id: string, text: string) => {
      const note: ChatNote = {
        id: `note-${Date.now()}`,
        author: 'You',
        text: text.trim(),
        createdAt: 'Just now',
      };
      notes.current.set(id, [note, ...(notes.current.get(id) ?? [])]);
      publish();
    },
    [publish],
  );

  const resolve = useCallback(
    (id: string) => {
      void call('POST', `/workspaces/${session.workspaceId}/conversations/${id}/close`)
        .then(() => refresh())
        .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
    },
    [call, refresh, session.workspaceId],
  );

  return {
    conversations,
    selectedId,
    typing: NOT_TYPING,
    select,
    send,
    addNote,
    resolve,
    retry,
    discard,
    /** Core's chat API here has no attachments: the screen says so instead of dropping them. */
    canAttach: false,
    state,
    error: expired ? TOKEN_EXPIRED : error,
    expired,
    offers,
    acceptOffer,
    declineOffer,
    notice,
    dismissNotice,
    status,
    goAvailable,
  };
}
