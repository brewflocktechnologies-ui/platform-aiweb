import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toArchivedChat, type Transcript } from '../../archives/coreArchive.ts';
import {
  ARCHIVE_FORBIDDEN,
  CoreError,
  coreClient,
  coreErrorText,
  TOKEN_EXPIRED,
  type CoreCall,
  type CoreConversation,
  type CoreMessagePage,
  type CoreSession,
} from './api.ts';

/** Closed chats are fetched this many at a time, newest first. */
export const PAGE_SIZE = 20;
const IDLE: Transcript = { state: 'idle', messages: [] };

const describe = (e: unknown) =>
  e instanceof CoreError
    ? e.status === 403
      ? ARCHIVE_FORBIDDEN
      : coreErrorText(e, e.message)
    : e instanceof Error
      ? e.message
      : String(e);

/**
 * Dev only: the workspace's closed chats from platform-core and, for the open one, its transcript. Core lists
 * them for a supervisor (workspace admin) token only; an agent token is refused (403) and says so.
 */
export function useCoreArchive(session: CoreSession) {
  // A 401 on any call means the pasted token ran out: stop asking until a new token comes (a new session object)
  const [expiredToken, setExpiredToken] = useState('');
  const expired = expiredToken === session.token;
  const call = useMemo<CoreCall>(() => {
    const client = coreClient(session);
    return async <T = unknown>(method: string, path: string, body?: unknown): Promise<T> => {
      try {
        return await client<T>(method, path, body);
      } catch (e) {
        if (e instanceof CoreError && e.status === 401) setExpiredToken(session.token);
        throw e;
      }
    };
  }, [session]);

  const [metas, setMetas] = useState<CoreConversation[]>([]);
  const [transcripts, setTranscripts] = useState<Record<string, Transcript>>({});
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const cursor = useRef('');
  const busy = useRef(false);
  const have = useRef(new Map<string, Transcript>());
  const ws = `/workspaces/${session.workspaceId}`;

  /** `first` starts over, `more` adds older chats, `refresh` adds chats closed since (what is loaded stays). */
  const load = useCallback(
    async (mode: 'first' | 'more' | 'refresh') => {
      if (busy.current) return;
      busy.current = true;
      setLoading(true);
      try {
        const before = mode === 'more' && cursor.current ? `&beforeId=${cursor.current}` : '';
        const page = await call<{ items: CoreConversation[] }>(
          'GET',
          `${ws}/conversations?lifecycle=CLOSED&limit=${PAGE_SIZE}${before}`,
        );
        const items = page.items;
        setMetas((prev) => {
          const fresh = new Set(items.map((c) => c.id));
          const kept = prev.filter((c) => !fresh.has(c.id));
          return mode === 'more' ? [...kept, ...items] : mode === 'first' ? items : [...items, ...kept];
        });
        if (mode === 'more' || mode === 'first' || !cursor.current) {
          cursor.current = items.at(-1)?.id ?? cursor.current;
          setHasMore(items.length === PAGE_SIZE);
        }
        setError('');
      } catch (e) {
        setError(describe(e));
      } finally {
        busy.current = false;
        setLoading(false);
      }
    },
    [call, ws],
  );

  useEffect(() => {
    void load('first');
    const visible = () => document.visibilityState === 'visible' && void load('refresh');
    document.addEventListener('visibilitychange', visible);
    return () => document.removeEventListener('visibilitychange', visible);
  }, [load]);

  const current = metas.some((c) => c.id === selectedId) ? selectedId : (metas[0]?.id ?? '');

  const readTranscript = useCallback(
    async (id: string) => {
      const set = (t: Transcript) => {
        have.current.set(id, t);
        setTranscripts((prev) => ({ ...prev, [id]: t }));
      };
      set({ state: 'loading', messages: [] });
      try {
        const messages: Transcript['messages'][number][] = [];
        let page: CoreMessagePage;
        do {
          const after = Math.max(0, ...messages.map((m) => m.seq));
          page = await call<CoreMessagePage>('GET', `${ws}/conversations/${id}/messages?afterSeq=${after}`);
          messages.push(...page.items);
        } while (page.hasMore);
        set({ state: 'ready', messages });
      } catch (e) {
        set({ state: 'error', messages: [], error: describe(e) });
      }
    },
    [call, ws],
  );

  useEffect(() => {
    if (current && !have.current.has(current)) void readTranscript(current);
  }, [current, readTranscript]);

  const chats = useMemo(
    () => metas.map((meta) => toArchivedChat(meta, transcripts[meta.id] ?? IDLE, metas)),
    [metas, transcripts],
  );

  return {
    chats,
    selectedId: current,
    select: setSelectedId,
    loading,
    error: expired ? TOKEN_EXPIRED : error,
    expired,
    hasMore,
    loadMore: useCallback(() => load('more'), [load]),
    refresh: useCallback(() => load('refresh'), [load]),
    retryTranscript: useCallback(
      (id: string) => {
        have.current.delete(id);
        void readTranscript(id);
      },
      [readTranscript],
    ),
  };
}
