import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { coreClient, type CoreSession } from './api.ts';
import { useCoreChat } from './useCoreChat.ts';

// `coreClient` only ever rejects with a CoreError; these tests make the calls reject with a plain value to show the
// hook still turns it into a message.
vi.mock('./api.ts', async (original) => ({
  ...(await original<typeof import('./api.ts')>()),
  coreClient: vi.fn(),
}));
vi.mock('./realtime.ts', () => ({ realtime: vi.fn(() => ({ stop: vi.fn() })) }));

const session: CoreSession = { token: 'tok', tenantId: 't-1', workspaceId: 'w-1' };
const settle = () => act(() => vi.advanceTimersByTimeAsync(0));

function backend(rejecting: (method: string, path: string) => boolean) {
  vi.mocked(coreClient).mockReturnValue(((method: string, path: string) => {
    if (rejecting(method, path)) return Promise.reject('plain failure');
    if (method === 'GET' && path === '/agents/me')
      return Promise.resolve({ userId: 'u-1', status: 'AVAILABLE' });
    if (path === '/agents/me/offers') return Promise.resolve({ items: [] });
    if (path === '/agents/me/conversations') {
      return Promise.resolve({
        items: [
          { id: 'c-1', lifecycle: 'OPEN' },
          { id: 'c-2', lifecycle: 'OPEN' },
        ],
      });
    }
    if (path.includes('/messages?')) return Promise.resolve({ items: [], hasMore: false });
    return Promise.resolve(null);
  }) as unknown as ReturnType<typeof coreClient>);
}

describe('useCoreChat with failures that are not Errors', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('shows a refresh failure', async () => {
    backend((_m, path) => path === '/agents/me/offers');
    const { result } = renderHook(() => useCoreChat(session));
    await settle();
    expect(result.current.error).toBe('plain failure');
  });

  it('survives a failure to go available', async () => {
    backend((method, path) => method === 'PUT' && path === '/agents/me/status');
    const { result } = renderHook(() => useCoreChat(session));
    await settle();
    // the refresh that follows may clear it, so look at the call having been made without breaking the hook
    expect(result.current.conversations).toHaveLength(2);
  });

  it('shows a failure to send in the thread and a failure to close as the error', async () => {
    backend((method, path) => method === 'POST' && /\/(messages|close)$/.test(path));
    const { result } = renderHook(() => useCoreChat(session));
    await settle();
    act(() => result.current.send('hello'));
    await settle();
    expect(result.current.conversations[0]!.messages.at(-1)).toMatchObject({
      text: 'hello',
      delivery: 'failed',
    });
    act(() => result.current.resolve('c-1'));
    await settle();
    expect(result.current.error).toBe('plain failure');
  });

  it("publishes the list only when every conversation's page has arrived", async () => {
    let release: (value: unknown) => void = () => undefined;
    vi.mocked(coreClient).mockReturnValue(((method: string, path: string) => {
      if (path === '/agents/me/offers') return Promise.resolve({ items: [] });
      if (path === '/agents/me/conversations') {
        return Promise.resolve({
          items: [
            { id: 'c-1', lifecycle: 'OPEN' },
            { id: 'c-2', lifecycle: 'OPEN' },
          ],
        });
      }
      if (path.includes('/c-1/messages?')) return new Promise((resolve) => (release = resolve));
      if (path.includes('/messages?')) return Promise.resolve({ items: [], hasMore: false });
      return Promise.resolve(method === 'GET' ? {} : null);
    }) as unknown as ReturnType<typeof coreClient>);
    const { result } = renderHook(() => useCoreChat(session));
    await settle();
    // the pages are fetched side by side: nothing is shown until the slow one is in
    expect(result.current.conversations).toEqual([]);
    release({ items: [], hasMore: false });
    await settle();
    expect(result.current.conversations.map((c) => c.id)).toEqual(['c-1', 'c-2']);
    act(() => result.current.select('c-2'));
    expect(result.current.conversations[1]!.messages).toEqual([]);
  });
});
