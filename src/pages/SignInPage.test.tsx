import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthProvider } from '../auth.tsx';
import { SignInPage } from './SignInPage.tsx';

const renderPage = (mode: 'signin' | 'signup') =>
  render(
    <MemoryRouter initialEntries={['/start']}>
      <AuthProvider>
        <Routes>
          <Route path="/start" element={<SignInPage mode={mode} />} />
          <Route path="/tenants" element={<h1>Tenants landing</h1>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );

const stored = () =>
  JSON.parse(sessionStorage.getItem('aiweb.session') ?? 'null') as { name: string; email: string };

describe('SignInPage (mock sign-in)', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  it('shows the sign-in copy and the Remember me option, but no name field', () => {
    renderPage('signin');
    expect(screen.getByRole('heading', { level: 1, name: 'Welcome Back' })).toBeInTheDocument();
    expect(screen.getByText('Meet your AI Support Team.')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Remember me' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Full name')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sign Up' })).toHaveAttribute('href', '/sign-up');
  });

  it('titles the tab for the screen', () => {
    const { unmount } = renderPage('signin');
    expect(document.title).toBe('Log In | Support Platform');
    unmount();
    renderPage('signup');
    expect(document.title).toBe('Sign Up | Support Platform');
  });

  it('makes the switch link readable on a dark card: the brand foreground token, underlined', () => {
    renderPage('signin');
    const link = screen.getByRole('link', { name: 'Sign Up' });
    expect(link).toHaveClass('text-brand-foreground', 'underline');
    expect(link).not.toHaveClass('text-brand');
  });

  it('shows the sign-up copy with a name field and no Remember me', () => {
    renderPage('signup');
    expect(screen.getByRole('heading', { level: 1, name: 'Join Brewflock' })).toBeInTheDocument();
    expect(screen.getByText('Build your AI Frontline.')).toBeInTheDocument();
    expect(screen.getByLabelText(/Full name/)).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Remember me' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Log In' })).toHaveAttribute('href', '/sign-in');
  });

  it('signs in with the typed email and lands on the tenants', async () => {
    const user = userEvent.setup({ delay: null });
    renderPage('signin');
    const email = screen.getByLabelText(/Email or username/);
    await user.clear(email);
    await user.type(email, 'jordan@example.com');
    await user.type(screen.getByLabelText(/^Password/), 'secret');
    await user.click(screen.getByRole('button', { name: /Log In/ }));
    expect(await screen.findByRole('heading', { name: 'Tenants landing' })).toBeInTheDocument();
    expect(stored()).toMatchObject({ name: 'Jordan', email: 'jordan@example.com' });
  });

  it('signs up with the prefilled default account', async () => {
    const user = userEvent.setup({ delay: null });
    renderPage('signup');
    await user.type(screen.getByLabelText(/Full name/), 'Sam Rivera');
    await user.type(screen.getByLabelText(/^Password/), 'secret');
    await user.click(screen.getByRole('button', { name: /Create Account/ }));
    expect(await screen.findByRole('heading', { name: 'Tenants landing' })).toBeInTheDocument();
    expect(stored()).toMatchObject({ name: 'Alex Morgan', email: 'alex@brewflock.ai' });
  });

  it('uses the default account when the email field was typed empty', async () => {
    const user = userEvent.setup({ delay: null });
    renderPage('signin');
    await user.clear(screen.getByLabelText(/Email or username/));
    await user.click(screen.getByRole('button', { name: 'Google' }));
    expect(await screen.findByRole('heading', { name: 'Tenants landing' })).toBeInTheDocument();
    expect(stored().email).toBe('alex@brewflock.ai');
  });

  it.each(['Google', 'GitHub', 'SSO'])('signs in through the %s button (mock)', async (provider) => {
    const user = userEvent.setup({ delay: null });
    renderPage('signin');
    await user.click(screen.getByRole('button', { name: provider }));
    expect(await screen.findByRole('heading', { name: 'Tenants landing' })).toBeInTheDocument();
    expect(stored().email).toBe('alex@brewflock.ai');
  });

  it('toggles between dark and light mode', async () => {
    const user = userEvent.setup({ delay: null });
    localStorage.setItem('aiweb.mode', 'light');
    renderPage('signin');
    await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
    expect(localStorage.getItem('aiweb.mode')).toBe('dark');
    await user.click(screen.getByRole('button', { name: 'Switch to light mode' }));
    expect(localStorage.getItem('aiweb.mode')).toBe('light');
    expect(screen.getByRole('button', { name: 'Switch to dark mode' })).toBeInTheDocument();
  });

  it('shows and hides the password', async () => {
    const user = userEvent.setup({ delay: null });
    renderPage('signin');
    const password = screen.getByLabelText(/^Password/);
    expect(password).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password).toHaveAttribute('type', 'password');
  });
});
