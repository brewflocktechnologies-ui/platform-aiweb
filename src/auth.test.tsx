import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from './auth.tsx';

function Probe({ email = 'jo@x.io' }: Readonly<{ email?: string }>) {
  const { session, mock, signIn, signOut } = useAuth();
  return (
    <div>
      <output>{session ? `${session.name}|${session.email}|${session.role}` : 'none'}</output>
      <span>{mock ? 'mock' : 'real'}</span>
      <button onClick={() => void signIn(email)}>in</button>
      <button onClick={signOut}>out</button>
    </div>
  );
}

describe('auth (mock sign-in)', () => {
  beforeEach(() => sessionStorage.clear());
  afterEach(() => vi.unstubAllEnvs());

  it('throws outside a provider', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<Probe />)).toThrow('useAuth needs an AuthProvider');
    spy.mockRestore();
  });

  it('signs in with a capitalised name, stores the session, and signs out', async () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(screen.getByRole('status')).toHaveTextContent('none');
    expect(screen.getByText('mock')).toBeInTheDocument();
    await userEvent.click(screen.getByText('in'));
    expect(screen.getByRole('status')).toHaveTextContent('Jo|jo@x.io|Tenant Owner');
    expect(JSON.parse(sessionStorage.getItem('aiweb.session')!)).toMatchObject({ email: 'jo@x.io' });
    await userEvent.click(screen.getByText('out'));
    expect(screen.getByRole('status')).toHaveTextContent('none');
    expect(sessionStorage.getItem('aiweb.session')).toBeNull();
  });

  it('knows the demo owner and falls back to "User" for an empty name', async () => {
    const { rerender } = render(
      <AuthProvider>
        <Probe email="alex@brewflock.ai" />
      </AuthProvider>,
    );
    await userEvent.click(screen.getByText('in'));
    expect(screen.getByRole('status')).toHaveTextContent('Alex Morgan|alex@brewflock.ai');
    rerender(
      <AuthProvider>
        <Probe email="@nothing.io" />
      </AuthProvider>,
    );
    await userEvent.click(screen.getByText('in'));
    expect(screen.getByRole('status')).toHaveTextContent('User|@nothing.io');
  });

  it('restores a saved session and ignores a corrupt one', () => {
    sessionStorage.setItem('aiweb.session', JSON.stringify({ name: 'Zed', email: 'z@z', role: 'R' }));
    const first = render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Zed|z@z|R');
    first.unmount();
    sessionStorage.setItem('aiweb.session', '{not json');
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(screen.getByRole('status')).toHaveTextContent('none');
  });

  it('is not mock when a BFF base is configured', () => {
    vi.stubEnv('VITE_BFF_BASE', 'http://bff.example.test');
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    expect(screen.getByText('real')).toBeInTheDocument();
  });
});
