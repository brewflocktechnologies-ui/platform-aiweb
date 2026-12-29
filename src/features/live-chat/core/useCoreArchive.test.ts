import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ARCHIVE_FORBIDDEN,
  TOKEN_EXPIRED,
  type CoreConversation,
  type CoreMessage,
  type CoreSession,
} from './api.ts';
import { PAGE_SIZE, useCoreArchive } from './useCoreArchive.ts';

const session: CoreSession = { token: 'tok', tenantId: 't-1', workspaceId: 'w-1' };

interface Backend {
  closed: CoreConversation[];
  messages: Record<string, CoreMessage[]>;
  pageSize: number;
  reply: Record<string, [number, unknown][]>;
}
let backend: Backend;
let requests: { method: string; path: string }[];

const closed = (id: string, extra: Partial<CoreConversation> = {}): CoreConversation => ({
  id,
  lifecycle: 'CLOSED',
  customer: { displayName: `Visitor ${id}` },
  subject: `Subject ${id}`,
  createdAt: '2024-02-15T10:00:00Z',
  closedAt: '2024-02-15T10:05:00Z',
  closeReason: 'AGENT_CLOSED',
  lastMessageSeq: 2,
  ...extra,
});
const many = (n: number) =>
  Array.from({ length: n }, (_, i) => closed(`c-${String(i + 1).padStart(2, '0')}`));
const msg = (seq: number, body = `m${seq}`): CoreMessage => ({
  seq,
  senderType: seq % 2 ? 'CUSTOMER' : 'AGENT',
  body,
  createdAt: '2024-02-15T10:01:00Z',
});

function respond(status: number, body: unknown) {
  return Promise.resolve({ status, ok: status < 400, json: () => Promise.resolve(body) });
}
function handle(url: string, init: RequestInit) {
  const method = init.method ?? 'GET';
  const path = url.replace('/chat-api/api/v1/chat', '');
  requests.push({ method, path });
  const key = `${method} ${path.split('?')[0]}`;
  const queued = backend.reply[key];
  if (queued?.length) {
    const [status, body] = queued.shift()!;
    return respond(status, body);
  }
  if (key === 'GET /workspaces/w-1/conversations') {
    const params = new URLSearchParams(path.split('?')[1]);
    const before = params.get('beforeId');
    const start = before ? backend.closed.findIndex((c) => c.id === before) + 1 : 0;
    return respond(200, { items: backend.closed.slice(start, start + Number(params.get('limit'))) });
  }
  const list = /^GET \/workspaces\/w-1\/conversations\/([^/]+)\/messages$/.exec(key);
  if (list) {
    const after = Number(new URLSearchParams(path.split('?')[1]).get('afterSeq'));
    const rest = (backend.messages[list[1]!] ?? []).filter((m) => m.seq > after);
    return respond(200, { items: rest.slice(0, backend.pageSize), hasMore: rest.length > backend.pageSize });
  }
  return respond(404, {});
}

const lists = () => requests.filter((r) => r.path.startsWith('/workspaces/w-1/conversations?'));
const transcriptCalls = (id: string) =>
  requests.filter((r) => r.path.startsWith(`/workspaces/w-1/conversations/${id}/messages`));
const ids = (hook: { current: ReturnType<typeof useCoreArchive> }) => hook.current.chats.map((c) => c.id);

async function mount(s: CoreSession = session) {
  const hook = renderHook(({ s: current }) => useCoreArchive(current), { initialProps: { s } });
  await waitFor(() => expect(hook.result.current.loading).toBe(false));
  return hook;
}

describe('useCoreArchive', () => {
  beforeEach(() => {
    backend = { closed: [], messages: {}, pageSize: 100, reply: {} };
    requests = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init: RequestInit) => handle(url, init)),
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('loads the first page of closed chats, newest first as core sends them', async () => {
    backend.closed = many(3);
    const { result } = await mount();
    expect(lists()[0]!.path).toBe(`/workspaces/w-1/conversations?lifecycle=CLOSED&limit=${PAGE_SIZE}`);
    expect(ids(result)).toEqual(['c-01', 'c-02', 'c-03']);
    expect(result.current.hasMore).toBe(false);
    expect(result.current.error).toBe('');
    expect(result.current.chats[0]).toMatchObject({ customerName: 'Visitor c-01', snippet: 'Subject c-01' });
  });

  it.each([
    [PAGE_SIZE, true],
    [PAGE_SIZE - 1, false],
    [0, false],
  ])('with %i chats in a page, hasMore is %s', async (count, more) => {
    backend.closed = many(count);
    const { result } = await mount();
    expect(result.current.hasMore).toBe(more);
  });

  it('loads older chats after the last one, and adds them without duplicates', async () => {
    backend.closed = many(25);
    const { result } = await mount();
    expect(result.current.chats).toHaveLength(20);
    expect(result.current.hasMore).toBe(true);
    // core repeats the last chat of the page: it must not show twice
    backend.reply['GET /workspaces/w-1/conversations'] = [
      [200, { items: [backend.closed[19], ...backend.closed.slice(20)] }],
    ];
    await act(() => result.current.loadMore());
    expect(lists().at(-1)!.path).toBe(
      `/workspaces/w-1/conversations?lifecycle=CLOSED&limit=${PAGE_SIZE}&beforeId=c-20`,
    );
    expect(ids(result)).toEqual(many(25).map((c) => c.id));
    expect(result.current.hasMore).toBe(false);
  });

  it('puts chats closed since on top on refresh, and keeps the rest and the paging', async () => {
    backend.closed = many(25);
    const { result } = await mount();
    backend.closed = [closed('new'), ...many(25)];
    await act(() => result.current.refresh());
    expect(ids(result).slice(0, 2)).toEqual(['new', 'c-01']);
    expect(result.current.chats).toHaveLength(21);
    expect(result.current.hasMore).toBe(true);
    await act(() => result.current.loadMore());
    expect(lists().at(-1)!.path).toContain('beforeId=c-20');
  });

  it('sets the paging from a refresh when the first load had failed', async () => {
    backend.closed = many(PAGE_SIZE);
    backend.reply['GET /workspaces/w-1/conversations'] = [[500, { detail: 'boom' }]];
    const { result } = await mount();
    expect(result.current.error).toBe('500 boom');
    expect(result.current.chats).toEqual([]);
    await act(() => result.current.refresh());
    expect(result.current.error).toBe('');
    expect(result.current.chats).toHaveLength(PAGE_SIZE);
    expect(result.current.hasMore).toBe(true);
  });

  it('keeps what is loaded and says so when loading more fails', async () => {
    backend.closed = many(25);
    const { result } = await mount();
    backend.reply['GET /workspaces/w-1/conversations'] = [[500, { detail: 'boom' }]];
    await act(() => result.current.loadMore());
    expect(result.current.error).toBe('500 boom');
    expect(result.current.chats).toHaveLength(20);
    await act(() => result.current.loadMore());
    expect(result.current.error).toBe('');
    expect(result.current.chats).toHaveLength(25);
  });

  it('runs one load at a time', async () => {
    backend.closed = many(3);
    const { result } = await mount();
    const before = lists().length;
    await act(async () => {
      await Promise.all([result.current.refresh(), result.current.refresh()]);
    });
    expect(lists()).toHaveLength(before + 1);
  });

  it('refreshes when the tab becomes visible, not when it is hidden', async () => {
    backend.closed = many(2);
    const { result } = await mount();
    const before = lists().length;
    const state = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(lists()).toHaveLength(before);
    backend.closed = [closed('new'), ...many(2)];
    state.mockReturnValue('visible');
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    await waitFor(() => expect(ids(result)[0]).toBe('new'));
    expect(lists()).toHaveLength(before + 1);
  });

  it('stops listening for the tab on unmount', async () => {
    const { unmount } = await mount();
    const remove = vi.spyOn(document, 'removeEventListener');
    unmount();
    expect(remove).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
  });

  describe('the transcript', () => {
    it('is read for the open chat, in pages, and then shown', async () => {
      backend.closed = many(2);
      backend.messages['c-01'] = [msg(1), msg(2), msg(3)];
      backend.pageSize = 2;
      const { result } = await mount();
      await waitFor(() => expect(result.current.chats[0]!.transcript?.state).toBe('ready'));
      expect(transcriptCalls('c-01').map((r) => r.path)).toEqual([
        '/workspaces/w-1/conversations/c-01/messages?afterSeq=0',
        '/workspaces/w-1/conversations/c-01/messages?afterSeq=2',
      ]);
      expect(result.current.chats[0]!.messages.map((m) => m.text)).toContain('m3');
      expect(result.current.chats[1]!.transcript?.state).toBe('idle');
    });

    it('is read once: going back to a chat does not read it again', async () => {
      backend.closed = many(2);
      backend.messages = { 'c-01': [msg(1)], 'c-02': [msg(1)] };
      const { result } = await mount();
      await waitFor(() => expect(result.current.chats[0]!.transcript?.state).toBe('ready'));
      act(() => result.current.select('c-02'));
      await waitFor(() => expect(result.current.chats[1]!.transcript?.state).toBe('ready'));
      act(() => result.current.select('c-01'));
      act(() => result.current.select('c-02'));
      await waitFor(() => expect(result.current.selectedId).toBe('c-02'));
      expect(transcriptCalls('c-01')).toHaveLength(1);
      expect(transcriptCalls('c-02')).toHaveLength(1);
    });

    it('shows loading while it is being read', async () => {
      backend.closed = many(1);
      let release: () => void = () => undefined;
      const real = vi.mocked(fetch).getMockImplementation()!;
      vi.mocked(fetch).mockImplementation(((url: string, init: RequestInit) =>
        String(url).includes('/messages')
          ? new Promise((resolve) => (release = () => resolve(real(url, init))))
          : real(url, init)) as typeof fetch);
      const { result } = await mount();
      await waitFor(() => expect(result.current.chats[0]!.transcript?.state).toBe('loading'));
      await act(async () => release());
      await waitFor(() => expect(result.current.chats[0]!.transcript?.state).toBe('ready'));
    });

    it('says why it failed, and reads again on retry', async () => {
      backend.closed = many(1);
      backend.messages['c-01'] = [msg(1)];
      backend.reply['GET /workspaces/w-1/conversations/c-01/messages'] = [[500, { detail: 'boom' }]];
      const { result } = await mount();
      await waitFor(() => expect(result.current.chats[0]!.transcript?.state).toBe('error'));
      expect(result.current.chats[0]!.transcript?.error).toBe('500 boom');
      act(() => result.current.retryTranscript('c-01'));
      await waitFor(() => expect(result.current.chats[0]!.transcript?.state).toBe('ready'));
      expect(transcriptCalls('c-01')).toHaveLength(2);
    });

    it('says the token cannot read it on a 403', async () => {
      backend.closed = many(1);
      backend.reply['GET /workspaces/w-1/conversations/c-01/messages'] = [[403, {}]];
      const { result } = await mount();
      await waitFor(() => expect(result.current.chats[0]!.transcript?.state).toBe('error'));
      expect(result.current.chats[0]!.transcript?.error).toBe(ARCHIVE_FORBIDDEN);
    });
  });

  it('opens the first chat, and falls back to it when the selected one is not loaded', async () => {
    backend.closed = many(3);
    const { result } = await mount();
    expect(result.current.selectedId).toBe('c-01');
    act(() => result.current.select('c-03'));
    expect(result.current.selectedId).toBe('c-03');
    act(() => result.current.select('gone'));
    expect(result.current.selectedId).toBe('c-01');
  });

  it('has no selection when there are no chats', async () => {
    const { result } = await mount();
    expect(result.current.selectedId).toBe('');
    expect(transcriptCalls('')).toHaveLength(0);
  });

  it('says only a supervisor token can list them on a 403', async () => {
    backend.reply['GET /workspaces/w-1/conversations'] = [[403, { code: 'CHAT_FORBIDDEN' }]];
    const { result } = await mount();
    expect(result.current.error).toBe(ARCHIVE_FORBIDDEN);
    expect(result.current.expired).toBe(false);
  });

  it('marks the token expired on a 401, and a new token loads again', async () => {
    backend.closed = many(2);
    backend.reply['GET /workspaces/w-1/conversations'] = [[401, {}]];
    const { result, rerender } = await mount();
    expect(result.current.expired).toBe(true);
    expect(result.current.error).toBe(TOKEN_EXPIRED);
    expect(result.current.chats).toEqual([]);
    rerender({ s: { ...session, token: 'tok-2' } });
    await waitFor(() => expect(ids(result)).toEqual(['c-01', 'c-02']));
    expect(result.current.expired).toBe(false);
    expect(result.current.error).toBe('');
    expect(lists()).toHaveLength(2);
  });
});
