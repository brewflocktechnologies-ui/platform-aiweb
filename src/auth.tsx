import { createContext, use, useCallback, useMemo, useState, type ReactNode } from 'react';

export interface Session {
  name: string;
  email: string;
  role: string;
}

interface AuthState {
  session: Session | null;
  /** True while sign-in is mock: no backend is connected and any credentials are accepted. */
  mock: boolean;
  signIn: (email: string) => Promise<void>;
  signOut: () => void;
}

const KEY = 'aiweb.session';
const AuthContext = createContext<AuthState | null>(null);

const readSession = (): Session | null => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Session | null;
  } catch {
    return null;
  }
};

/**
 * Mock sign-in. With `VITE_BFF_BASE` empty there is no backend: any credentials are accepted and the "session" is a
 * value in this tab's sessionStorage. It is not a security boundary. The real sign-in goes through the BFF.
 */
export function AuthProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [session, setSession] = useState<Session | null>(readSession);
  const mock = !import.meta.env.VITE_BFF_BASE;

  const signIn = useCallback(async (email: string) => {
    const local = email.split('@')[0] ?? '';
    const name = local.charAt(0).toUpperCase() + local.slice(1) || 'User';
    const next: Session = {
      name: email === 'alex@brewflock.ai' ? 'Alex Morgan' : name,
      email,
      role: 'Tenant Owner',
    };
    sessionStorage.setItem(KEY, JSON.stringify(next));
    setSession(next);
  }, []);
  const signOut = useCallback(() => {
    sessionStorage.removeItem(KEY);
    setSession(null);
  }, []);

  const value = useMemo(() => ({ session, mock, signIn, signOut }), [session, mock, signIn, signOut]);
  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthState {
  const value = use(AuthContext);
  if (!value) throw new Error('useAuth needs an AuthProvider');
  return value;
}
