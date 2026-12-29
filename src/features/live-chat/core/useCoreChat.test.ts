import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CoreConversation, CoreMessage, CoreOffer, CoreSession } from './api.ts';
import { CoreError, TOKEN_EXPIRED, coreErrorText } from './api.ts';
import { realtime, type RealtimeOptions } from './realtime.ts';
import {
  DROP_SHOWN_AFTER_MS,
  HEARTBEAT_MS,
  POLL_MS,
  RETRY_MAX_MS,
  RETRY_MIN_MS,
  receiptOf,
  toConversation,
  useCoreChat,
} from './useCoreChat.ts';

vi.mock('./realtime.ts', () => ({ realtime: vi.fn() }));

const session: CoreSession = { token: 'tok', tenantId: 't-1', workspaceId: 'w-1' };
const stop = vi.fn();
let rt: RealtimeOptions;

interface Backend {
  offers: CoreOffer[];
  conversations: CoreConversation[];
  messages: Record<string, CoreMessage[]>;
  pageSize: number;
  fail: Record<string, number>;
  reply: Record<string, [number, unknown]>;
  status: string;
  clientIds: Record<string, number>;
}
let backend: Backend;
let requests: { method: string; path: string; body?: unknown }[];

const msg = (seq: number, senderType: 'CUSTOMER' | 'AGENT', body: string): CoreMessage => ({
  seq,
  senderType,
  body,
  createdAt: '2026-01-01T10:05:00Z',
});
const offer = (id: string, extra: Partial<CoreOffer> = {}): CoreOffer => ({
  id,
  conversationId: `c-${id}`,
  subject: `About ${id}`,
  customerDisplayName: `Visitor ${id}`,
  offerExpiresAt: new Date(Date.now() + 60_000).toISOString(),
  ...extra,
});
const conv = (id: string, extra: Partial<CoreConversation> = {}): CoreConversation => ({
  id,
  lifecycle: 'OPEN',
  customer: { displayName: `Visitor ${id}` },
  subject: `Subject ${id}`,
  ...extra,
});

function respond(status: number, body: unknown) {
  return Promise.resolve({
    status,
    ok: status < 400,
    json: () => Promise.resolve(body),
  });
}

function handle(url: string, init: RequestInit) {
  const method = init.method ?? 'GET';
  const path = url.replace('/chat-api/api/v1/chat', '');
  const body = typeof init.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined;
  requests.push({ method, path, body });
  const key = `${method} ${path.split('?')[0]}`;
  const canned = backend.reply[key];
  if (canned) return respond(canned[0], canned[1]);
  for (const [pattern, left] of Object.entries(backend.fail)) {
    if (left > 0 && key.includes(pattern)) {
      backend.fail[pattern] = left - 1;
      return respond(500, { detail: 'boom' });
    }
  }
  if (key === 'GET /agents/me') return respond(200, { userId: 'u-1', status: backend.status });
  if (key === 'PUT /agents/me/status') {
    backend.status = (body as { status: string }).status;
    return respond(200, { userId: 'u-1', status: backend.status });
  }
  if (key === 'GET /agents/me/offers') return respond(200, { items: backend.offers });
  if (key === 'GET /agents/me/conversations') return respond(200, { items: backend.conversations });
  const post = /^POST \/workspaces\/w-1\/conversations\/([^/]+)\/messages$/.exec(key);
  if (post) {
    const { clientMessageId, body: text } = body as { clientMessageId: string; body: string };
    const all = (backend.messages[post[1]!] ??= []);
    const seq = backend.clientIds[clientMessageId] ?? Math.max(0, ...all.map((m) => m.seq)) + 1;
    if (backend.clientIds[clientMessageId] === undefined) {
      backend.clientIds[clientMessageId] = seq;
      all.push(msg(seq, 'AGENT', text));
    }
    return respond(200, { seq });
  }
  const list = /^GET \/workspaces\/w-1\/conversations\/([^/]+)\/messages$/.exec(key);
  if (list) {
    const after = Number(new URLSearchParams(path.split('?')[1]).get('afterSeq'));
    const rest = (backend.messages[list[1]!] ?? []).filter((m) => m.seq > after);
    return respond(200, { items: rest.slice(0, backend.pageSize), hasMore: rest.length > backend.pageSize });
  }
  return respond(204, undefined);
}

const calls = (method: string, path: string | RegExp) =>
  requests.filter(
    (r) => r.method === method && (typeof path === 'string' ? r.path === path : path.test(r.path)),
  );
const settle = () => act(() => vi.advanceTimersByTimeAsync(0));

async function mount() {
  const hook = renderHook(() => useCoreChat(session));
  await settle();
  return hook;
}

describe('useCoreChat', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    backend = {
      offers: [],
      conversations: [],
      messages: {},
      pageSize: 100,
      fail: {},
      reply: {},
      status: 'AVAILABLE',
      clientIds: {},
    };
    requests = [];
    stop.mockClear();
    vi.mocked(realtime).mockImplementation((options) => {
      rt = options;
      return { stop };
    });
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init: RequestInit) => handle(url, init)),
    );
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('sets the agent available and sends a heartbeat on start', async () => {
    await mount();
    expect(calls('PUT', '/agents/me/status')[0]?.body).toEqual({ status: 'AVAILABLE' });
    expect(calls('PUT', /^\/agents\/me\/sessions\//)).toHaveLength(1);
  });

  it('shows an error when going available fails', async () => {
    backend.fail['PUT /agents/me/status'] = 1;
    // keep the first refresh pending: a finished one would clear the message
    vi.mocked(fetch).mockImplementation(((url: string, init: RequestInit) =>
      String(url).endsWith('/offers') ? new Promise(() => undefined) : handle(url, init)) as typeof fetch);
    const { result } = await mount();
    expect(result.current.error).toBe('500 boom');
  });

  it('beats on an interval and survives a failed heartbeat', async () => {
    const { result } = await mount();
    backend.fail['PUT /agents/me/sessions'] = 1;
    await act(() => vi.advanceTimersByTimeAsync(HEARTBEAT_MS));
    await act(() => vi.advanceTimersByTimeAsync(HEARTBEAT_MS));
    expect(calls('PUT', /^\/agents\/me\/sessions\//)).toHaveLength(3);
    expect(result.current.error).toBe('');
  });

  it('beats on every server ping', async () => {
    await mount();
    act(() => rt.onPing?.());
    await settle();
    expect(calls('PUT', /^\/agents\/me\/sessions\//)).toHaveLength(2);
  });

  it('lists the offers and the open conversations as the dashboard shapes, accepting nothing by itself', async () => {
    backend.offers = [offer('o-1'), offer('o-2')];
    backend.conversations = [conv('c-1'), conv('c-2', { lifecycle: 'CLOSED' })];
    backend.messages['c-1'] = [msg(1, 'CUSTOMER', 'Hello'), msg(2, 'AGENT', 'Hi there')];
    const { result } = await mount();
    expect(result.current.offers.map((o) => o.id)).toEqual(['o-1', 'o-2']);
    expect(calls('POST', /assignments/)).toHaveLength(0);
    expect(result.current.conversations).toHaveLength(1);
    const [first] = result.current.conversations;
    expect(first).toMatchObject({ id: 'c-1', name: 'Visitor c-1', title: 'Subject c-1', unread: 0 });
    expect(first!.messages.map((m) => [m.id, m.sender, m.author, m.text])).toEqual([
      ['m-1', 'visitor', 'Visitor c-1', 'Hello'],
      ['m-2', 'agent', 'You', 'Hi there'],
    ]);
    expect(first!.messages[0]!.timestamp).toMatch(/\d{2}:\d{2}\s?(am|pm)/);
    expect(result.current.selectedId).toBe('c-1');
    expect(result.current.typing).toEqual({});
    expect(result.current.notice).toBe('');
  });

  describe('answering an offer', () => {
    const ACCEPT = '/workspaces/w-1/assignments/o-1/accept';
    const DECLINE = '/workspaces/w-1/assignments/o-1/decline';

    async function withOffer(extra: Partial<CoreOffer> = {}) {
      const o = offer('o-1', { conversationId: 'c-2', ...extra });
      backend.offers = [o];
      backend.conversations = [conv('c-1'), conv('c-2')];
      const hook = await mount();
      return { ...hook, o };
    }
    const answer = (run: () => Promise<unknown>) =>
      act(async () => {
        await run();
        await vi.advanceTimersByTimeAsync(0);
      });

    it('accepts: posts, removes the offer, selects that conversation and refreshes', async () => {
      const { result, o } = await withOffer();
      expect(result.current.selectedId).toBe('c-1');
      backend.offers = [];
      const before = calls('GET', '/agents/me/offers').length;
      await answer(() => result.current.acceptOffer(o));
      expect(calls('POST', ACCEPT)).toHaveLength(1);
      expect(result.current.offers).toEqual([]);
      expect(result.current.selectedId).toBe('c-2');
      expect(result.current.notice).toBe('');
      expect(calls('GET', '/agents/me/offers').length).toBeGreaterThan(before);
    });

    it('declines: posts, removes the offer and keeps the selection', async () => {
      const { result, o } = await withOffer();
      backend.offers = [];
      await answer(() => result.current.declineOffer(o));
      expect(calls('POST', DECLINE)).toHaveLength(1);
      expect(calls('POST', ACCEPT)).toHaveLength(0);
      expect(result.current.offers).toEqual([]);
      expect(result.current.selectedId).toBe('c-1');
    });

    it('removes the offer and says why when someone else took it (409)', async () => {
      const { result, o } = await withOffer();
      backend.offers = [];
      backend.reply[`POST ${ACCEPT}`] = [409, { code: 'CHAT_ASSIGNMENT_STATE_CONFLICT' }];
      await answer(() => result.current.acceptOffer(o));
      expect(result.current.offers).toEqual([]);
      expect(result.current.notice).toBe(
        coreErrorText(new CoreError('x', 409, 'CHAT_ASSIGNMENT_STATE_CONFLICT'), ''),
      );
      expect(result.current.notice).toMatch(/already answered/);
      expect(result.current.selectedId).toBe('c-1');
    });

    it('removes the offer when it no longer exists (404)', async () => {
      const { result, o } = await withOffer();
      backend.offers = [];
      backend.reply[`POST ${ACCEPT}`] = [404, {}];
      await answer(() => result.current.acceptOffer(o));
      expect(result.current.offers).toEqual([]);
      expect(result.current.notice).toBe('It no longer exists.');
    });

    it('keeps the offer with a fallback note on a server error', async () => {
      const { result, o } = await withOffer();
      backend.fail[`POST ${ACCEPT}`] = 1;
      await answer(() => result.current.acceptOffer(o));
      expect(result.current.offers.map((x) => x.id)).toEqual(['o-1']);
      expect(result.current.notice).toBe('Not accepted. Please try again.');
    });

    it('keeps the offer with a fallback note when the call fails without a CoreError', async () => {
      const { result, o } = await withOffer();
      const real = vi.mocked(fetch).getMockImplementation()!;
      vi.mocked(fetch).mockImplementation(((url: string, init: RequestInit) =>
        String(url).endsWith('/accept')
          ? Promise.reject(new Error('down'))
          : real(url, init)) as typeof fetch);
      await answer(() => result.current.acceptOffer(o));
      expect(result.current.offers.map((x) => x.id)).toEqual(['o-1']);
      expect(result.current.notice).toBe('Not accepted. Please try again.');
    });

    it('says "Not declined" when declining fails', async () => {
      const { result, o } = await withOffer();
      backend.fail[`POST ${DECLINE}`] = 1;
      await answer(() => result.current.declineOffer(o));
      expect(result.current.offers.map((x) => x.id)).toEqual(['o-1']);
      expect(result.current.notice).toBe('Not declined. Please try again.');
    });

    it('dismisses the notice', async () => {
      const { result, o } = await withOffer();
      backend.fail[`POST ${ACCEPT}`] = 1;
      await answer(() => result.current.acceptOffer(o));
      expect(result.current.notice).not.toBe('');
      act(() => result.current.dismissNotice());
      expect(result.current.notice).toBe('');
    });
  });

  describe('a stale offers list that arrives after the answer', () => {
    const ACCEPT = '/workspaces/w-1/assignments/o-1/accept';
    const DECLINE = '/workspaces/w-1/assignments/o-1/decline';
    const flush = () => act(() => vi.advanceTimersByTimeAsync(0));

    /** Every offers fetch from now on is answered with the list as it was when asked, but only once released. */
    function holdOffers() {
      const real = vi.mocked(fetch).getMockImplementation()!;
      const pending: (() => void)[] = [];
      vi.mocked(fetch).mockImplementation(((url: string, init: RequestInit) => {
        const answer = real(url, init);
        if (!String(url).endsWith('/agents/me/offers')) return answer;
        return new Promise((resolve) => pending.push(() => resolve(answer)));
      }) as typeof fetch);
      return {
        waiting: () => pending.length,
        release: async () => {
          pending.shift()?.();
          await flush();
        },
        stop: async () => {
          vi.mocked(fetch).mockImplementation(real);
          while (pending.length) await (async () => (pending.shift()?.(), flush()))();
        },
      };
    }

    async function start() {
      const o = offer('o-1', { conversationId: 'c-1' });
      backend.offers = [o];
      backend.conversations = [conv('c-1')];
      const hook = await mount();
      expect(hook.result.current.offers).toHaveLength(1);
      const held = holdOffers();
      // a refresh that is already running, with its offers fetch still open and the offer still listed
      await act(async () => {
        rt.onEvent();
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(held.waiting()).toBe(1);
      return { ...hook, o, held };
    }

    it('does not put an accepted offer back', async () => {
      const { result, o, held } = await start();
      let done: Promise<unknown> = Promise.resolve();
      await act(async () => {
        done = result.current.acceptOffer(o);
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(calls('POST', ACCEPT)).toHaveLength(1);
      backend.offers = [];
      await held.release();
      expect(result.current.offers).toEqual([]);
      await held.stop();
      await act(() => done);
      expect(result.current.offers).toEqual([]);
    });

    it('does not put a declined offer back', async () => {
      const { result, o, held } = await start();
      let done: Promise<unknown> = Promise.resolve();
      await act(async () => {
        done = result.current.declineOffer(o);
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(calls('POST', DECLINE)).toHaveLength(1);
      backend.offers = [];
      await held.release();
      expect(result.current.offers).toEqual([]);
      await held.stop();
      await act(() => done);
      expect(result.current.offers).toEqual([]);
    });

    it('keeps an offer refused as gone (409) off the screen even if a stale list has it', async () => {
      const { result, o, held } = await start();
      backend.reply[`POST ${ACCEPT}`] = [409, { code: 'CHAT_ASSIGNMENT_STATE_CONFLICT' }];
      let done: Promise<unknown> = Promise.resolve();
      await act(async () => {
        done = result.current.acceptOffer(o);
        await vi.advanceTimersByTimeAsync(0);
      });
      await held.release();
      expect(result.current.offers).toEqual([]);
      expect(result.current.notice).toMatch(/already answered/);
      await held.stop();
      await act(() => done);
      expect(result.current.offers).toEqual([]);
    });

    it('forgets the answered offer once core stops listing it, so the same id can come back', async () => {
      const { result, o, held } = await start();
      let done: Promise<unknown> = Promise.resolve();
      await act(async () => {
        done = result.current.acceptOffer(o);
        await vi.advanceTimersByTimeAsync(0);
      });
      backend.offers = [];
      await held.release();
      // the next fetch no longer lists it: it is forgotten
      await held.stop();
      await act(() => done);
      expect(result.current.offers).toEqual([]);
      backend.offers = [o];
      await act(async () => {
        rt.onEvent();
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(result.current.offers.map((x) => x.id)).toEqual(['o-1']);
    });

    it('keeps the offer after a 500 on accept, and a later fetch still shows it', async () => {
      const { result, o, held } = await start();
      backend.fail[`POST ${ACCEPT}`] = 1;
      let done: Promise<unknown> = Promise.resolve();
      await act(async () => {
        done = result.current.acceptOffer(o);
        await vi.advanceTimersByTimeAsync(0);
      });
      await held.release();
      expect(result.current.offers.map((x) => x.id)).toEqual(['o-1']);
      await held.stop();
      await act(() => done);
      expect(result.current.offers.map((x) => x.id)).toEqual(['o-1']);
      expect(result.current.notice).toBe('Not accepted. Please try again.');
      await act(async () => {
        rt.onEvent();
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(result.current.offers.map((x) => x.id)).toEqual(['o-1']);
    });
  });

  describe('telling core what the agent has received and read', () => {
    const DELIVERED = '/workspaces/w-1/conversations/c-1/delivered-cursor';
    const READ = '/workspaces/w-1/conversations/c-1/read-cursor';
    const refreshNow = () =>
      act(async () => {
        rt.onEvent();
        await vi.advanceTimersByTimeAsync(0);
      });
    const visibility = (value: 'visible' | 'hidden') =>
      vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(value);
    afterEach(() => vi.restoreAllMocks());

    it('tells delivered once per new visitor message, not on every refresh', async () => {
      backend.conversations = [conv('c-1')];
      backend.messages['c-1'] = [msg(1, 'CUSTOMER', 'a'), msg(2, 'AGENT', 'mine')];
      await mount();
      expect(calls('PUT', DELIVERED).map((r) => r.body)).toEqual([{ lastDeliveredSeq: 1 }]);
      await refreshNow();
      expect(calls('PUT', DELIVERED)).toHaveLength(1);
      backend.messages['c-1']!.push(msg(3, 'CUSTOMER', 'b'));
      await refreshNow();
      expect(calls('PUT', DELIVERED).map((r) => r.body)).toEqual([
        { lastDeliveredSeq: 1 },
        { lastDeliveredSeq: 3 },
      ]);
    });

    it('tells nothing for a conversation without visitor messages', async () => {
      backend.conversations = [conv('c-1')];
      backend.messages['c-1'] = [msg(1, 'AGENT', 'mine')];
      await mount();
      expect(calls('PUT', /-cursor$/)).toHaveLength(0);
    });

    it('tells read only for the selected conversation while the tab is visible', async () => {
      visibility('visible');
      backend.conversations = [conv('c-1'), conv('c-2')];
      backend.messages = { 'c-1': [msg(1, 'CUSTOMER', 'a')], 'c-2': [msg(1, 'CUSTOMER', 'b')] };
      const { result } = await mount();
      expect(calls('PUT', READ).map((r) => r.body)).toEqual([{ lastReadSeq: 1 }]);
      expect(calls('PUT', '/workspaces/w-1/conversations/c-2/read-cursor')).toHaveLength(0);
      expect(calls('PUT', '/workspaces/w-1/conversations/c-2/delivered-cursor')).toHaveLength(1);
      act(() => result.current.select('c-2'));
      await settle();
      expect(calls('PUT', '/workspaces/w-1/conversations/c-2/read-cursor')).toHaveLength(1);
    });

    it('tells read only once the hidden tab becomes visible', async () => {
      const spy = visibility('hidden');
      backend.conversations = [conv('c-1')];
      backend.messages['c-1'] = [msg(1, 'CUSTOMER', 'a')];
      await mount();
      expect(calls('PUT', DELIVERED)).toHaveLength(1);
      expect(calls('PUT', READ)).toHaveLength(0);
      // still hidden: coming back events that do not show the tab change nothing
      act(() => void document.dispatchEvent(new Event('visibilitychange')));
      await settle();
      expect(calls('PUT', READ)).toHaveLength(0);
      spy.mockReturnValue('visible');
      act(() => void document.dispatchEvent(new Event('visibilitychange')));
      await settle();
      expect(calls('PUT', READ).map((r) => r.body)).toEqual([{ lastReadSeq: 1 }]);
    });

    it('rolls back a failed delivered or read cursor and retries on the next refresh', async () => {
      visibility('visible');
      backend.conversations = [conv('c-1')];
      backend.messages['c-1'] = [msg(1, 'CUSTOMER', 'a')];
      backend.fail[`PUT ${DELIVERED}`] = 1;
      backend.fail[`PUT ${READ}`] = 1;
      await mount();
      expect(calls('PUT', DELIVERED)).toHaveLength(1);
      expect(calls('PUT', READ)).toHaveLength(1);
      await refreshNow();
      expect(calls('PUT', DELIVERED)).toHaveLength(2);
      expect(calls('PUT', READ)).toHaveLength(2);
      await refreshNow();
      expect(calls('PUT', DELIVERED)).toHaveLength(2);
      expect(calls('PUT', READ)).toHaveLength(2);
    });

    it('stops listening for the tab coming back on unmount', async () => {
      const { unmount } = await mount();
      const remove = vi.spyOn(document, 'removeEventListener');
      unmount();
      expect(remove).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
    });

    it('shows the receipts of the agent messages from the visitor cursors', async () => {
      backend.conversations = [conv('c-1', { peerLastDeliveredSeq: 2, peerLastReadSeq: 1 })];
      backend.messages['c-1'] = [
        msg(1, 'AGENT', 'one'),
        msg(2, 'AGENT', 'two'),
        msg(3, 'AGENT', 'three'),
        msg(4, 'CUSTOMER', 'visitor'),
      ];
      const { result } = await mount();
      expect(result.current.conversations[0]!.messages.map((m) => m.receipt)).toEqual([
        'read',
        'delivered',
        'sent',
        undefined,
      ]);
    });
  });

  describe('conversations that cannot be read', () => {
    const MSGS = (id: string) => `/workspaces/w-1/conversations/${id}/messages`;
    const fetches = (id: string) => calls('GET', new RegExp(`^${MSGS(id)}`)).length;
    async function two() {
      backend.conversations = [conv('c-1'), conv('c-2')];
      backend.messages = { 'c-1': [msg(1, 'CUSTOMER', 'a')], 'c-2': [msg(1, 'CUSTOMER', 'b')] };
    }

    it('updates the others when one fails, says so, retries and recovers', async () => {
      await two();
      backend.fail[`GET ${MSGS('c-2')}`] = 1;
      const { result } = await mount();
      expect(result.current.conversations.map((c) => c.id)).toEqual(['c-1', 'c-2']);
      expect(result.current.conversations[0]!.messages).toHaveLength(1);
      expect(result.current.conversations[1]!.messages).toEqual([]);
      expect(result.current.error).toBe('Could not update 1 chat. Retrying…');
      await act(() => vi.advanceTimersByTimeAsync(RETRY_MIN_MS));
      expect(result.current.conversations[1]!.messages).toHaveLength(1);
      expect(result.current.error).toBe('');
    });

    it('counts several failed chats in the plural', async () => {
      await two();
      backend.fail['/messages'] = 2;
      const { result } = await mount();
      expect(result.current.error).toBe('Could not update 2 chats. Retrying…');
    });

    it.each([403, 404])('drops a chat that answers %i, without an error or a retry', async (status) => {
      await two();
      backend.reply[`GET ${MSGS('c-2')}`] = [status, {}];
      const { result } = await mount();
      act(() => rt.onState('live'));
      expect(result.current.conversations.map((c) => c.id)).toEqual(['c-1']);
      expect(result.current.error).toBe('');
      const before = fetches('c-2');
      await act(() => vi.advanceTimersByTimeAsync(RETRY_MAX_MS * 2));
      expect(fetches('c-2')).toBe(before);
    });

    it('selects another chat when the selected one is dropped', async () => {
      await two();
      backend.reply[`GET ${MSGS('c-1')}`] = [404, {}];
      const { result } = await mount();
      expect(result.current.selectedId).toBe('c-2');
    });

    it('treats a 401 as an expired token and does not retry', async () => {
      await two();
      backend.reply[`GET ${MSGS('c-2')}`] = [401, {}];
      const { result } = await mount();
      act(() => rt.onState('live'));
      expect(result.current.expired).toBe(true);
      expect(result.current.error).toBe(TOKEN_EXPIRED);
      const before = fetches('c-2');
      await act(() => vi.advanceTimersByTimeAsync(RETRY_MAX_MS * 2));
      expect(fetches('c-2')).toBe(before);
    });
  });

  describe('retrying a failed refresh', () => {
    const MSGS = '/workspaces/w-1/conversations/c-1/messages';
    const fetches = () => calls('GET', new RegExp(`^${MSGS}`)).length;
    async function failing() {
      backend.conversations = [conv('c-1')];
      backend.messages = { 'c-1': [msg(1, 'CUSTOMER', 'a')] };
      backend.fail[`GET ${MSGS}`] = 100;
      const hook = await mount();
      act(() => rt.onState('live'));
      return hook;
    }
    const at = async (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

    it('doubles the wait each time and caps it', async () => {
      await failing();
      let count = fetches();
      expect(count).toBe(1);
      for (const wait of [2000, 4000, 8000, 16000, RETRY_MAX_MS, RETRY_MAX_MS]) {
        await at(wait - 1);
        expect(fetches()).toBe(count);
        await at(1);
        expect(fetches()).toBe(++count);
      }
      expect(RETRY_MIN_MS).toBe(2000);
    });

    it('starts again from the shortest wait after a success, and clears the error', async () => {
      const { result } = await failing();
      await at(RETRY_MIN_MS);
      backend.fail = {};
      await at(RETRY_MIN_MS * 2);
      expect(result.current.error).toBe('');
      backend.fail[`GET ${MSGS}`] = 100;
      await act(async () => {
        rt.onEvent();
        await vi.advanceTimersByTimeAsync(0);
      });
      const count = fetches();
      await at(RETRY_MIN_MS - 1);
      expect(fetches()).toBe(count);
      await at(1);
      expect(fetches()).toBe(count + 1);
    });

    it('retries a refresh that failed for another reason, such as the offers call', async () => {
      backend.fail['GET /agents/me/offers'] = 1;
      const { result } = await mount();
      expect(result.current.error).toBe('500 boom');
      await act(() => vi.advanceTimersByTimeAsync(RETRY_MIN_MS));
      expect(result.current.error).toBe('');
    });

    it('does not retry after a 401', async () => {
      backend.reply['GET /agents/me/offers'] = [401, {}];
      await mount();
      const count = calls('GET', '/agents/me/offers').length;
      await at(RETRY_MAX_MS * 3);
      expect(calls('GET', '/agents/me/offers')).toHaveLength(count);
    });

    it('stops the retry timer on unmount', async () => {
      const { unmount } = await failing();
      unmount();
      const total = requests.length;
      await at(RETRY_MAX_MS * 3);
      expect(requests.length).toBe(total);
    });
  });

  describe('an expired access token', () => {
    it('is set by a 401 on any call, and stops the heartbeat and the polling', async () => {
      const { result } = await mount();
      expect(result.current.expired).toBe(false);
      backend.reply['GET /agents/me/offers'] = [401, {}];
      await act(async () => {
        rt.onEvent();
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(result.current.expired).toBe(true);
      expect(result.current.error).toBe(TOKEN_EXPIRED);
      const beats = calls('PUT', /^\/agents\/me\/sessions\//).length;
      const polls = calls('GET', '/agents/me/offers').length;
      await act(() => vi.advanceTimersByTimeAsync(HEARTBEAT_MS * 3));
      act(() => rt.onPing?.());
      await settle();
      expect(calls('PUT', /^\/agents\/me\/sessions\//)).toHaveLength(beats);
      expect(calls('GET', '/agents/me/offers')).toHaveLength(polls);
    });

    it('is set by a revoked realtime state', async () => {
      const { result } = await mount();
      act(() => rt.onState('revoked', 'closed by the server (4500)'));
      expect(result.current.expired).toBe(true);
      expect(result.current.error).toBe(TOKEN_EXPIRED);
    });

    it('goes away with a new token', async () => {
      const { result, rerender } = renderHook(({ s }) => useCoreChat(s), { initialProps: { s: session } });
      await settle();
      act(() => rt.onState('revoked'));
      expect(result.current.expired).toBe(true);
      rerender({ s: { ...session, token: 'tok-2' } });
      await settle();
      expect(result.current.expired).toBe(false);
      expect(result.current.error).toBe('');
    });
  });

  describe('the agent status', () => {
    const refreshNow = () =>
      act(async () => {
        rt.onEvent();
        await vi.advanceTimersByTimeAsync(0);
      });

    it('starts available and follows the status core reports', async () => {
      const { result } = await mount();
      expect(result.current.status).toBe('AVAILABLE');
      backend.status = 'AWAY';
      await refreshNow();
      expect(result.current.status).toBe('AWAY');
    });

    it('goes back to available, then refreshes', async () => {
      const { result } = await mount();
      backend.status = 'AWAY';
      await refreshNow();
      const puts = calls('PUT', '/agents/me/status').length;
      const gets = calls('GET', '/agents/me').length;
      await act(async () => {
        await result.current.goAvailable();
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(calls('PUT', '/agents/me/status')).toHaveLength(puts + 1);
      expect(calls('PUT', '/agents/me/status').at(-1)!.body).toEqual({ status: 'AVAILABLE' });
      expect(calls('GET', '/agents/me').length).toBeGreaterThan(gets);
      expect(result.current.status).toBe('AVAILABLE');
      expect(result.current.notice).toBe('');
    });

    it('says so when going available fails, and still refreshes', async () => {
      const { result } = await mount();
      backend.status = 'AWAY';
      await refreshNow();
      backend.fail['PUT /agents/me/status'] = 1;
      const gets = calls('GET', '/agents/me').length;
      await act(async () => {
        await result.current.goAvailable();
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(result.current.notice).toBe('Could not set you available. Please try again.');
      expect(calls('GET', '/agents/me').length).toBeGreaterThan(gets);
      expect(result.current.status).toBe('AWAY');
    });
  });

  describe('offers that leave the list', () => {
    const refreshNow = () =>
      act(async () => {
        rt.onEvent();
        await vi.advanceTimersByTimeAsync(0);
      });

    it('notes an expired offer by the visitor name', async () => {
      const { result } = await mount();
      backend.offers = [offer('o-1', { offerExpiresAt: new Date(Date.now() + 10_000).toISOString() })];
      await refreshNow();
      expect(result.current.offers).toHaveLength(1);
      vi.setSystemTime(Date.now() + 11_000);
      backend.offers = [];
      await refreshNow();
      expect(result.current.offers).toEqual([]);
      expect(result.current.notice).toBe('The offer from Visitor o-1 expired.');
    });

    it('says "a visitor" when the offer has no name', async () => {
      const { result } = await mount();
      backend.offers = [
        offer('o-1', {
          customerDisplayName: undefined,
          offerExpiresAt: new Date(Date.now() + 1000).toISOString(),
        }),
      ];
      await refreshNow();
      backend.offers = [];
      await refreshNow();
      expect(result.current.notice).toBe('The offer from a visitor expired.');
    });

    it('says nothing when an offer goes before its time is up', async () => {
      const { result } = await mount();
      backend.offers = [offer('o-1')];
      await refreshNow();
      backend.offers = [];
      await refreshNow();
      expect(result.current.offers).toEqual([]);
      expect(result.current.notice).toBe('');
    });
  });

  it('pages through the messages with afterSeq', async () => {
    backend.conversations = [conv('c-1')];
    backend.messages['c-1'] = [1, 2, 3].map((n) => msg(n, 'CUSTOMER', `m${n}`));
    backend.pageSize = 2;
    const { result } = await mount();
    const urls = calls('GET', /messages/).map((r) => r.path);
    expect(urls).toEqual([
      '/workspaces/w-1/conversations/c-1/messages?afterSeq=0',
      '/workspaces/w-1/conversations/c-1/messages?afterSeq=2',
    ]);
    expect(result.current.conversations[0]!.messages).toHaveLength(3);
    // a later refresh asks only for what is newer
    backend.messages['c-1']!.push(msg(4, 'CUSTOMER', 'm4'));
    await act(async () => {
      rt.onEvent();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(calls('GET', /messages/).at(-1)!.path).toMatch(/afterSeq=3$/);
    expect(result.current.conversations[0]!.messages).toHaveLength(4);
  });

  it('counts unread visitor messages of other conversations and clears them on select', async () => {
    backend.conversations = [conv('c-1'), conv('c-2')];
    backend.messages = {
      'c-1': [msg(1, 'CUSTOMER', 'a')],
      'c-2': [msg(1, 'CUSTOMER', 'b'), msg(2, 'AGENT', 'mine'), msg(3, 'CUSTOMER', 'c')],
    };
    const { result } = await mount();
    expect(result.current.selectedId).toBe('c-1');
    expect(result.current.conversations.map((c) => c.unread)).toEqual([0, 2]);
    act(() => result.current.select('c-2'));
    expect(result.current.selectedId).toBe('c-2');
    expect(result.current.conversations.map((c) => c.unread)).toEqual([0, 0]);
    backend.messages['c-1']!.push(msg(2, 'CUSTOMER', 'again'));
    await act(async () => {
      rt.onEvent();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.conversations.map((c) => c.unread)).toEqual([1, 0]);
  });

  it('selects the first conversation again when the selected one is gone', async () => {
    backend.conversations = [conv('c-1'), conv('c-2')];
    const { result } = await mount();
    act(() => result.current.select('c-2'));
    backend.conversations = [conv('c-1')];
    await act(async () => {
      rt.onEvent();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.selectedId).toBe('c-1');
    backend.conversations = [];
    await act(async () => {
      rt.onEvent();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.selectedId).toBe('');
    expect(result.current.conversations).toEqual([]);
  });

  it('sends a trimmed message, then refreshes', async () => {
    backend.conversations = [conv('c-1')];
    const { result } = await mount();
    const before = calls('GET', '/agents/me/conversations').length;
    act(() => result.current.send('  hello  '));
    await settle();
    const [post] = calls('POST', '/workspaces/w-1/conversations/c-1/messages');
    expect(post!.body).toMatchObject({ body: 'hello' });
    expect((post!.body as { clientMessageId: string }).clientMessageId).toMatch(/[0-9a-f-]{36}/);
    expect(calls('GET', '/agents/me/conversations').length).toBe(before + 1);
  });

  it('ignores an empty message and a send with nothing selected', async () => {
    const empty = await mount();
    act(() => empty.result.current.send('hi'));
    backend.conversations = [conv('c-1')];
    const { result } = await mount();
    act(() => result.current.send('   '));
    await settle();
    expect(calls('POST', /messages$/)).toHaveLength(0);
  });

  it('keeps a message that could not be sent in the thread, with the reason', async () => {
    backend.conversations = [conv('c-1')];
    const { result } = await mount();
    backend.fail['POST /workspaces/w-1/conversations/c-1/messages'] = 1;
    act(() => result.current.send('x'));
    await settle();
    const failed = result.current.conversations[0]!.messages.at(-1)!;
    expect(failed).toMatchObject({
      text: 'x',
      delivery: 'failed',
      error: 'Could not send. Check the connection and try again.',
    });
    expect(result.current.error).toBe('');
  });

  describe('sending a message', () => {
    const POST = '/workspaces/w-1/conversations/c-1/messages';
    const posts = () => calls('POST', POST).map((r) => r.body as { clientMessageId: string; body: string });
    const thread = (hook: { current: ReturnType<typeof useCoreChat> }, index = 0) =>
      hook.current.conversations[index]!.messages;

    async function ready() {
      backend.conversations = [conv('c-1'), conv('c-2')];
      return mount();
    }
    async function fail(hook: Awaited<ReturnType<typeof ready>>, text = 'x') {
      act(() => hook.result.current.send(text));
      await settle();
      return thread(hook.result).at(-1)!;
    }

    it("shows the message as sending at once, then core's message replaces it without a duplicate", async () => {
      const { result } = await ready();
      act(() => result.current.send('  hello  '));
      const pending = thread(result).at(-1)!;
      expect(pending).toMatchObject({ sender: 'agent', author: 'You', text: 'hello', delivery: 'sending' });
      expect(pending.id).toMatch(/^out-/);
      await settle();
      expect(thread(result)).toHaveLength(1);
      expect(thread(result)[0]).toMatchObject({ text: 'hello', id: 'm-1' });
      expect(thread(result)[0]!.delivery).toBeUndefined();
      expect(posts()[0]!.body).toBe('hello');
    });

    it.each([
      ['a network failure', undefined, 'Could not send. Check the connection and try again.'],
      ['a closed conversation', [409, { code: 'CHAT_CONVERSATION_CLOSED' }], 'The conversation is closed.'],
      ['an expired token', [401, {}], 'Your access token expired. Connect again with a new one.'],
    ] as const)('leaves the message as not sent after %s', async (_name, reply, text) => {
      const hook = await ready();
      if (reply) backend.reply[`POST ${POST}`] = [reply[0], reply[1]];
      else {
        const real = vi.mocked(fetch).getMockImplementation()!;
        vi.mocked(fetch).mockImplementation(((url: string, init: RequestInit) =>
          init.method === 'POST' ? Promise.reject(new TypeError('down')) : real(url, init)) as typeof fetch);
      }
      const failed = await fail(hook);
      expect(failed).toMatchObject({ text: 'x', delivery: 'failed', error: text });
      expect(hook.result.current.error).toBe(reply?.[0] === 401 ? TOKEN_EXPIRED : '');
      expect(hook.result.current.expired).toBe(reply?.[0] === 401);
    });

    it("retries with the same clientMessageId and shows core's message once", async () => {
      const hook = await ready();
      const { result } = hook;
      backend.fail[`POST ${POST}`] = 1;
      const failed = await fail(hook, 'again');
      act(() => result.current.retry(failed.id));
      expect(thread(result).at(-1)).toMatchObject({ delivery: 'sending', error: undefined });
      await settle();
      const sent = posts();
      expect(sent).toHaveLength(2);
      expect(sent[1]!.clientMessageId).toBe(sent[0]!.clientMessageId);
      expect(backend.messages['c-1']).toHaveLength(1);
      expect(thread(result)).toHaveLength(1);
      expect(thread(result)[0]!.delivery).toBeUndefined();
    });

    it('stays failed when the retry fails again', async () => {
      const hook = await ready();
      backend.fail[`POST ${POST}`] = 2;
      const failed = await fail(hook);
      act(() => hook.result.current.retry(failed.id));
      await settle();
      expect(thread(hook.result).at(-1)).toMatchObject({ delivery: 'failed', id: failed.id });
      expect(posts()).toHaveLength(2);
    });

    it('ignores retry and discard for unknown ids and for messages not failed', async () => {
      const { result } = await ready();
      act(() => result.current.send('x'));
      const sending = thread(result).at(-1)!;
      act(() => {
        result.current.retry('out-nope');
        result.current.discard('out-nope');
        result.current.retry(sending.id);
        result.current.discard(sending.id);
      });
      await settle();
      expect(posts()).toHaveLength(1);
      expect(thread(result)).toHaveLength(1);
      act(() => {
        result.current.retry('m-1');
        result.current.discard('m-1');
      });
      await settle();
      expect(posts()).toHaveLength(1);
      expect(thread(result)).toHaveLength(1);
    });

    it('discards a failed message and sends nothing', async () => {
      const hook = await ready();
      backend.fail[`POST ${POST}`] = 1;
      const failed = await fail(hook);
      act(() => hook.result.current.discard(failed.id));
      await settle();
      expect(thread(hook.result)).toEqual([]);
      expect(posts()).toHaveLength(1);
    });

    it('shows a failed message only in its own conversation', async () => {
      const hook = await ready();
      backend.fail[`POST ${POST}`] = 1;
      await fail(hook);
      expect(thread(hook.result, 0)).toHaveLength(1);
      expect(thread(hook.result, 1)).toEqual([]);
    });

    it('sends nothing for whitespace', async () => {
      const { result } = await ready();
      act(() => result.current.send('  \n '));
      await settle();
      expect(posts()).toHaveLength(0);
      expect(thread(result)).toEqual([]);
    });

    it('drops the entry after a success that gives no seq', async () => {
      const { result } = await ready();
      backend.reply[`POST ${POST}`] = [200, {}];
      act(() => result.current.send('x'));
      await settle();
      expect(thread(result)).toEqual([]);
    });

    it('drops the entry after a success with an empty answer', async () => {
      const { result } = await ready();
      backend.reply[`POST ${POST}`] = [204, undefined];
      act(() => result.current.send('x'));
      await settle();
      expect(thread(result)).toEqual([]);
    });

    it('does not offer attachments', async () => {
      const { result } = await ready();
      expect(result.current.canAttach).toBe(false);
    });
  });

  it('resolves a conversation by closing it, then refreshing', async () => {
    backend.conversations = [conv('c-1')];
    const { result } = await mount();
    backend.conversations = [];
    act(() => result.current.resolve('c-1'));
    await settle();
    expect(calls('POST', '/workspaces/w-1/conversations/c-1/close')).toHaveLength(1);
    expect(result.current.conversations).toEqual([]);
  });

  it('shows the error when closing fails', async () => {
    backend.conversations = [conv('c-1')];
    const { result } = await mount();
    backend.fail['/close'] = 1;
    act(() => result.current.resolve('c-1'));
    await settle();
    expect(result.current.error).toBe('500 boom');
  });

  it('adds notes newest first to their conversation', async () => {
    backend.conversations = [conv('c-1')];
    const { result } = await mount();
    act(() => result.current.addNote('c-1', '  first '));
    vi.setSystemTime(Date.now() + 5);
    act(() => result.current.addNote('c-1', 'second'));
    expect(result.current.conversations[0]!.notes.map((n) => [n.author, n.text, n.createdAt])).toEqual([
      ['You', 'second', 'Just now'],
      ['You', 'first', 'Just now'],
    ]);
  });

  it('refreshes when realtime connects or publishes', async () => {
    await mount();
    const before = calls('GET', '/agents/me/conversations').length;
    await act(async () => {
      rt.onConnected();
      await vi.advanceTimersByTimeAsync(0);
    });
    await act(async () => {
      rt.onEvent();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(calls('GET', '/agents/me/conversations').length).toBe(before + 2);
  });

  it('runs one refresh at a time and repeats once for calls made during a run', async () => {
    backend.conversations = [conv('c-1')];
    await mount();
    const before = calls('GET', '/agents/me/conversations').length;
    await act(async () => {
      rt.onEvent();
      rt.onEvent();
      rt.onEvent();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(calls('GET', '/agents/me/conversations').length).toBe(before + 2);
  });

  it('polls while not live, and stops polling once live', async () => {
    await mount();
    const count = () => calls('GET', '/agents/me/offers').length;
    const start = count();
    await act(() => vi.advanceTimersByTimeAsync(POLL_MS));
    expect(count()).toBe(start + 1);
    act(() => rt.onState('live'));
    await act(() => vi.advanceTimersByTimeAsync(POLL_MS * 3));
    expect(count()).toBe(start + 1);
    act(() => rt.onState('disconnected', 'closed (1006)'));
    await act(() => vi.advanceTimersByTimeAsync(POLL_MS));
    expect(count()).toBe(start + 2);
  });

  it('exposes the realtime state and shows then clears an error', async () => {
    backend.fail['GET /agents/me/offers'] = 1;
    const { result } = await mount();
    expect(result.current.state).toEqual({ value: 'connecting' });
    expect(result.current.error).toBe('500 boom');
    act(() => rt.onState('disconnected', 'closed (1006)'));
    expect(result.current.state).toEqual({ value: 'disconnected', why: 'closed (1006)' });
    await act(() => vi.advanceTimersByTimeAsync(POLL_MS));
    expect(result.current.error).toBe('');
  });

  describe('showing a drop of the live connection', () => {
    it('never shows a drop that heals within the delay', async () => {
      const { result } = await mount();
      act(() => rt.onState('live'));
      expect(result.current.state).toEqual({ value: 'live' });
      act(() => rt.onState('disconnected', 'closed (1006)'));
      await act(() => vi.advanceTimersByTimeAsync(DROP_SHOWN_AFTER_MS - 1));
      expect(result.current.state).toEqual({ value: 'live' });
      act(() => rt.onState('connecting'));
      act(() => rt.onState('live'));
      await act(() => vi.advanceTimersByTimeAsync(DROP_SHOWN_AFTER_MS * 2));
      expect(result.current.state).toEqual({ value: 'live' });
    });

    it('shows a drop that lasts the delay, with its reason', async () => {
      const { result } = await mount();
      act(() => rt.onState('live'));
      act(() => rt.onState('disconnected', 'closed (1006)'));
      await act(() => vi.advanceTimersByTimeAsync(DROP_SHOWN_AFTER_MS));
      expect(result.current.state).toEqual({ value: 'disconnected', why: 'closed (1006)' });
    });

    it('shows revoked at once, and any change when not showing live', async () => {
      const { result } = await mount();
      act(() => rt.onState('connecting'));
      expect(result.current.state).toEqual({ value: 'connecting' });
      act(() => rt.onState('live'));
      act(() => rt.onState('revoked', 'closed by the server (4500)'));
      expect(result.current.state).toEqual({ value: 'revoked', why: 'closed by the server (4500)' });
      act(() => rt.onState('disconnected', 'x'));
      expect(result.current.state).toEqual({ value: 'disconnected', why: 'x' });
    });

    it('shows off at once', async () => {
      const { result } = await mount();
      act(() => rt.onState('live'));
      act(() => rt.onState('off'));
      expect(result.current.state).toEqual({ value: 'off' });
    });

    it('polls as soon as the connection drops, before the drop is shown', async () => {
      await mount();
      act(() => rt.onState('live'));
      const count = () => calls('GET', '/agents/me/offers').length;
      const before = count();
      act(() => rt.onState('disconnected', 'x'));
      await act(() => vi.advanceTimersByTimeAsync(POLL_MS));
      expect(count()).toBe(before + 1);
    });

    it('clears a pending drop on unmount', async () => {
      const { result, unmount } = await mount();
      act(() => rt.onState('live'));
      act(() => rt.onState('disconnected', 'x'));
      unmount();
      await act(() => vi.advanceTimersByTimeAsync(DROP_SHOWN_AFTER_MS * 2));
      expect(result.current.state.value).not.toBe('disconnected');
      expect(vi.getTimerCount()).toBe(0);
    });
  });

  it('gets the realtime token from core', async () => {
    await mount();
    await rt.getToken();
    expect(calls('POST', '/agents/me/realtime/token')).toHaveLength(1);
  });

  it('stops realtime, the timers and the session on unmount', async () => {
    const { unmount } = await mount();
    const beats = calls('PUT', /^\/agents\/me\/sessions\//);
    const tab = beats[0]!.path.split('/').pop();
    unmount();
    expect(stop).toHaveBeenCalledTimes(1);
    expect(calls('DELETE', `/agents/me/sessions/${tab}`)).toHaveLength(1);
    const total = requests.length;
    await act(() => vi.advanceTimersByTimeAsync(POLL_MS * 6));
    expect(requests.length).toBe(total);
  });

  it('ignores a failing session delete on unmount', async () => {
    const { unmount } = await mount();
    vi.mocked(fetch).mockRejectedValue(new TypeError('gone'));
    expect(() => unmount()).not.toThrow();
    await settle();
  });
});

describe('toConversation', () => {
  it('uses the customer name and subject, and blank visitor details', () => {
    const c = toConversation(conv('c-9'), [msg(1, 'CUSTOMER', 'Hi')], 3, []);
    expect(c).toMatchObject({
      id: 'c-9',
      name: 'Visitor c-9',
      title: 'Subject c-9',
      unread: 3,
      status: 'online',
    });
    expect(c.visitor).toMatchObject({ email: '-', tags: [] });
    expect(c.quickReplies.length).toBeGreaterThan(0);
    expect(c.autoReplies).toEqual([]);
  });

  it('gives receipts to agent messages only', () => {
    const c = toConversation(
      { ...conv('c-9'), peerLastReadSeq: 2 },
      [msg(1, 'CUSTOMER', 'Hi'), msg(2, 'AGENT', 'Hello'), msg(3, 'AGENT', 'More')],
      0,
      [],
    );
    expect(c.messages.map((m) => m.receipt)).toEqual([undefined, 'read', 'sent']);
  });

  it('falls back when there is no customer name or subject', () => {
    const c = toConversation({ id: 'c-0', lifecycle: 'OPEN' }, [], 0, []);
    expect(c).toMatchObject({ name: 'Visitor', title: 'No subject', messages: [] });
    expect(
      toConversation({ id: 'c-0', lifecycle: 'OPEN', customer: {}, subject: '' }, [], 0, []),
    ).toMatchObject({
      name: 'Visitor',
      title: 'No subject',
    });
  });
});

describe('receiptOf', () => {
  const meta = (read?: number, delivered?: number) => ({
    ...conv('c-1'),
    peerLastReadSeq: read,
    peerLastDeliveredSeq: delivered,
  });

  it('is read up to the read cursor, delivered up to the delivered cursor, sent after', () => {
    expect(receiptOf(meta(2, 4), 2)).toBe('read');
    expect(receiptOf(meta(2, 4), 3)).toBe('delivered');
    expect(receiptOf(meta(2, 4), 4)).toBe('delivered');
    expect(receiptOf(meta(2, 4), 5)).toBe('sent');
  });

  it('counts a missing cursor as 0', () => {
    expect(receiptOf(meta(), 1)).toBe('sent');
    expect(receiptOf(meta(undefined, 1), 1)).toBe('delivered');
  });
});
