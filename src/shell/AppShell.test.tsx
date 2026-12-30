import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../auth.tsx';
import { AppShell } from './AppShell.tsx';

function Page() {
  return <p>page at {useLocation().pathname}</p>;
}

function Broken(): never {
  throw new Error('page failed');
}

function renderShell(path: string, signedIn = true, withBroken = false) {
  if (signedIn) {
    sessionStorage.setItem(
      'aiweb.session',
      JSON.stringify({ name: 'Alex Morgan', email: 'a@b.c', role: 'Tenant Owner' }),
    );
  }
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route element={<AppShell />}>
            {withBroken ? <Route path="/broken" element={<Broken />} /> : null}
            <Route path="*" element={<Page />} />
          </Route>
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('AppShell', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });
  afterEach(() => vi.unstubAllEnvs());

  it('titles the tab after the screen, including the screens that are not in the sidebar', () => {
    const titles: Record<string, string> = {
      '/tenants': 'Tenants | Support Platform',
      '/channels': 'Channels | Support Platform',
      '/chat': 'Chat | Support Platform',
      '/archived-chat': 'Archived chat | Support Platform',
      '/tenants/new': 'Add Tenant | Support Platform',
      '/archived': 'Archived Items | Support Platform',
    };
    for (const [path, title] of Object.entries(titles)) {
      const { unmount } = renderShell(path);
      expect(document.title, path).toBe(title);
      unmount();
    }
  });

  it('shows the sidebar entries, the page and the mock-data notice', () => {
    renderShell('/chat');
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    for (const name of ['Tenants', 'Channels', 'Chat', 'Archived chat']) {
      expect(within(nav).getByRole('link', { name })).toBeInTheDocument();
    }
    expect(within(nav).getByRole('link', { name: 'Chat' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText('page at /chat')).toBeInTheDocument();
    expect(screen.getByText('Mock data')).toBeInTheDocument();
    expect(screen.getByText('Alex Morgan')).toBeInTheDocument();
    expect(screen.getByText('Tenant Owner')).toBeInTheDocument();
  });

  it('does not say mock data when a BFF is configured', () => {
    vi.stubEnv('VITE_BFF_BASE', 'http://bff.example.test');
    renderShell('/chat');
    expect(screen.queryByText('Mock data')).not.toBeInTheDocument();
  });

  it('navigates within the app from the sidebar without reloading', async () => {
    renderShell('/tenants');
    await userEvent.click(
      within(screen.getByRole('navigation', { name: 'Primary' })).getByRole('link', { name: 'Channels' }),
    );
    expect(screen.getByText('page at /channels')).toBeInTheDocument();
    expect(
      within(screen.getByRole('navigation', { name: 'Breadcrumb' })).getByText('Channels'),
    ).toBeInTheDocument();
  });

  it('shows a breadcrumb back to the parent for a sub-screen and goes back', async () => {
    renderShell('/tenants/new');
    const crumb = screen.getByRole('navigation', { name: 'Breadcrumb' });
    expect(within(crumb).getByText('Add Tenant')).toBeInTheDocument();
    expect(within(crumb).getByText('Tenants')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Back to Tenants' }));
    expect(screen.getByText('page at /tenants')).toBeInTheDocument();
  });

  it('shows the archive sub-screen under Tenants', () => {
    renderShell('/archived');
    expect(
      within(screen.getByRole('navigation', { name: 'Breadcrumb' })).getByText('Archived Items'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Back to Tenants' })).toBeInTheDocument();
  });

  it('falls back to Tenants in the breadcrumb for an unknown path, and has no back button', () => {
    renderShell('/nowhere');
    expect(
      within(screen.getByRole('navigation', { name: 'Breadcrumb' })).getByText('Tenants'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Back to/ })).not.toBeInTheDocument();
  });

  it('shows no user block without a session', () => {
    renderShell('/tenants', false);
    expect(screen.queryByRole('button', { name: 'Log out' })).not.toBeInTheDocument();
  });

  it('logs out, clearing the session', async () => {
    renderShell('/tenants');
    await userEvent.click(screen.getByRole('button', { name: 'Log out' }));
    expect(sessionStorage.getItem('aiweb.session')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Log out' })).not.toBeInTheDocument();
  });

  it('switches between dark and light mode', async () => {
    localStorage.setItem('aiweb.mode', 'light');
    renderShell('/tenants');
    await userEvent.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
    expect(localStorage.getItem('aiweb.mode')).toBe('dark');
    expect(document.documentElement.dataset.dsMode).toBe('dark');
    await userEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }));
    expect(localStorage.getItem('aiweb.mode')).toBe('light');
    expect(screen.getByRole('button', { name: 'Switch to dark mode' })).toBeInTheDocument();
  });

  it('collapses and expands the sidebar', async () => {
    renderShell('/tenants');
    await userEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }));
    expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toBeInTheDocument();
  });

  it('shows an alert when the page throws, keeps the menu usable, and clears it on another page', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    renderShell('/broken', true, true);
    expect(screen.getByRole('alert')).toHaveTextContent('We could not show this page.');
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    await userEvent.click(within(nav).getByRole('link', { name: 'Chat' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('page at /chat')).toBeInTheDocument();
    log.mockRestore();
  });
});
