import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { CoreSession } from './api.ts';

/**
 * Dev only: the platform-core connections made on the Chat page (an agent's token) and on the Archived chat page
 * (a supervisor's token). They live here, above the pages, so going to another page and back does not lose them; they
 * are in memory only, so a reload ends them. They are separate because core lists closed chats for a supervisor and
 * the live chat needs an agent.
 */
interface Sessions {
  readonly chat: CoreSession | null;
  readonly archive: CoreSession | null;
  readonly setChat: (session: CoreSession | null) => void;
  readonly setArchive: (session: CoreSession | null) => void;
}

const Context = createContext<Sessions | null>(null);

export function CoreSessionsProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [chat, setChat] = useState<CoreSession | null>(null);
  const [archive, setArchive] = useState<CoreSession | null>(null);
  const value = useMemo(() => ({ chat, archive, setChat, setArchive }), [chat, archive]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useCoreSessions(): Sessions {
  const value = useContext(Context);
  if (!value) throw new Error('useCoreSessions needs CoreSessionsProvider');
  return value;
}
