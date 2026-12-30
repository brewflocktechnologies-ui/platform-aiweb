import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { coreClient, type CoreSession } from './api.ts';
import { useCoreArchive } from './useCoreArchive.ts';

// `coreClient` only ever rejects with a CoreError; these tests make the calls reject with other values to show the
// hook still turns them into a message.
vi.mock('./api.ts', async (original) => ({
  ...(await original<typeof import('./api.ts')>()),
  coreClient: vi.fn(),
}));

const session: CoreSession = { token: 'tok', tenantId: 't-1', workspaceId: 'w-1' };

function failing(listError: unknown, transcriptError?: unknown) {
  vi.mocked(coreClient).mockReturnValue(((_method: string, path: string) => {
    if (path.includes('/messages')) return Promise.reject(transcriptError);
    if (listError !== undefined) return Promise.reject(listError);
    return Promise.resolve({ items: [{ id: 'c-1', lifecycle: 'CLOSED' }] });
  }) as unknown as ReturnType<typeof coreClient>);
}

describe('useCoreArchive with failures that are not CoreErrors', () => {
  it('shows the message of an Error, and the text of anything else', async () => {
    failing(new Error('plain error'));
    const first = renderHook(() => useCoreArchive(session));
    await waitFor(() => expect(first.result.current.error).toBe('plain error'));
    failing('plain string');
    const second = renderHook(() => useCoreArchive(session));
    await waitFor(() => expect(second.result.current.error).toBe('plain string'));
  });

  it('shows them for a transcript too', async () => {
    failing(undefined, new Error('transcript error'));
    const { result } = renderHook(() => useCoreArchive(session));
    await waitFor(() => expect(result.current.chats[0]?.transcript?.error).toBe('transcript error'));
  });
});
