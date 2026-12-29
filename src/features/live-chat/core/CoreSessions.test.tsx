import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { CoreSession } from './api.ts';
import { CoreSessionsProvider, useCoreSessions } from './CoreSessions.tsx';

const agent: CoreSession = { token: 'a', tenantId: 't', workspaceId: 'w' };
const supervisor: CoreSession = { token: 's', tenantId: 't', workspaceId: 'w' };
const wrapper = ({ children }: { children: ReactNode }) => (
  <CoreSessionsProvider>{children}</CoreSessionsProvider>
);

describe('CoreSessions', () => {
  it('starts with no connection for the chat or the archive', () => {
    const { result } = renderHook(() => useCoreSessions(), { wrapper });
    expect(result.current.chat).toBeNull();
    expect(result.current.archive).toBeNull();
  });

  it('keeps the chat and the archive connections apart', () => {
    const { result } = renderHook(() => useCoreSessions(), { wrapper });
    act(() => result.current.setChat(agent));
    expect(result.current.chat).toBe(agent);
    expect(result.current.archive).toBeNull();
    act(() => result.current.setArchive(supervisor));
    expect(result.current.archive).toBe(supervisor);
    expect(result.current.chat).toBe(agent);
    act(() => result.current.setChat(null));
    expect(result.current.chat).toBeNull();
    expect(result.current.archive).toBe(supervisor);
  });

  it('is shared by everything below the provider', () => {
    const { result } = renderHook(() => ({ a: useCoreSessions(), b: useCoreSessions() }), { wrapper });
    act(() => result.current.a.setChat(agent));
    expect(result.current.b.chat).toBe(agent);
  });

  it('throws without the provider', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => renderHook(() => useCoreSessions())).toThrow('useCoreSessions needs CoreSessionsProvider');
    log.mockRestore();
  });
});
