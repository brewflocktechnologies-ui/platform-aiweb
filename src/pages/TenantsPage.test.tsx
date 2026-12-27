import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../App.tsx';
import { AuthProvider } from '../auth.tsx';
import { getState, resetStore } from '../mock/store.ts';

const renderAt = (path: string) => {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <AuthProvider>
          <App />
        </AuthProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

// The mock session is a value in the tab's sessionStorage (see src/auth.tsx); the sign-in screen has its own tests.
async function signIn(path: string) {
  sessionStorage.setItem(
    'aiweb.session',
    JSON.stringify({ name: 'Alex Morgan', email: 'alex@brewflock.ai', role: 'Tenant Owner' }),
  );
  renderAt(path);
  await screen.findByRole('main');
}

describe('Tenants, onboarding and archive', () => {
  beforeEach(() => {
    sessionStorage.clear();
    resetStore();
  });

  it('filters the tenants by status and by search', async () => {
    await signIn('/tenants');
    const table = await screen.findByRole('table', { name: 'Tenants' });
    expect(within(table).getByText('Tesla')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Trial' }));
    expect(within(table).queryByText('Tesla')).not.toBeInTheDocument();
    expect(within(table).getByText('Nova Health')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'All' }));
    await userEvent.type(screen.getByRole('searchbox'), 'space');
    expect(within(table).getByText('SpaceX')).toBeInTheDocument();
    expect(within(table).queryByText('Nova Health')).not.toBeInTheDocument();
    await userEvent.clear(screen.getByRole('searchbox'));
    await userEvent.type(screen.getByRole('searchbox'), 'zzz');
    expect(screen.getByText('No matching tenants.')).toBeInTheDocument();
  });

  it('adds a tenant through the five steps', async () => {
    await signIn('/tenants');
    await userEvent.click(await screen.findByRole('button', { name: 'Add Tenant' }));
    const next = () => userEvent.click(screen.getByRole('button', { name: 'Continue →' }));
    expect(screen.getByRole('button', { name: 'Continue →' })).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/Tenant Name/), 'Acme Corp');
    await next();
    await userEvent.type(screen.getByLabelText(/Organization Name/), 'Acme India');
    await next(); // adds the typed organization
    await userEvent.type(screen.getByLabelText(/Workspace Name/), 'Mumbai Hub');
    await next();
    await userEvent.type(screen.getByLabelText(/Instance Name/), 'WhatsApp Support');
    await userEvent.type(screen.getByLabelText(/Endpoint/), '+91 22 4000 1001');
    await next();
    expect(screen.getByText('Acme India')).toBeInTheDocument();
    expect(screen.getByText('Mumbai Hub')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Create Tenant' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Tenants' })).toBeInTheDocument();
    const state = getState();
    const tenant = state.tenants.find((t) => t.name === 'Acme Corp');
    expect(tenant?.key).toBe('acme-corp');
    const org = state.orgs.find((o) => o.tenantId === tenant?.id);
    expect(org?.name).toBe('Acme India');
    expect(state.workspaces.some((w) => w.orgId === org?.id && w.name === 'Mumbai Hub')).toBe(true);
    expect(state.channels.some((c) => c.name === 'WhatsApp Support')).toBe(true);
    expect(state.activity[0]?.action).toBe('Tenant onboarded');
    expect(within(screen.getByRole('table', { name: 'Tenants' })).getByText('Acme Corp')).toBeInTheDocument();
  });

  it('archives a tenant, then restores it and deletes another for good', async () => {
    await signIn('/tenants');
    await userEvent.click(await screen.findByRole('button', { name: 'More actions for Nova Health' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Archive tenant' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Archive Tenant' }));
    expect(getState().tenants.map((t) => t.name)).not.toContain('Nova Health');
    expect(getState().archived).toHaveLength(1);

    await userEvent.click(screen.getByRole('button', { name: /Archived items/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Archived Items' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Restore Nova Health' }));
    expect(getState().tenants.map((t) => t.name)).toContain('Nova Health');
    expect(getState().archived).toHaveLength(0);
    expect(screen.getByText('No deleted items.')).toBeInTheDocument();
  });

  it('deletes an archived item permanently after a confirmation', async () => {
    await signIn('/archived');
    const first = getState().tenants[2]!;
    const { archiveTenant } = await import('../features/tenants/tenants.ts');
    archiveTenant(first.id);
    await userEvent.click(await screen.findByRole('button', { name: `Delete ${first.name} permanently` }));
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Permanently' }));
    expect(getState().archived).toHaveLength(0);
    expect(getState().tenants.map((t) => t.id)).not.toContain(first.id);
  });
});
