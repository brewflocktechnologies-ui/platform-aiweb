import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { getState, resetStore } from '../mock/store.ts';
import { renderScreen } from '../test/render.tsx';
import { TenantOnboardingPage } from './TenantOnboardingPage.tsx';

type User = ReturnType<typeof userEvent.setup>;

const next = (user: User) => user.click(screen.getByRole('button', { name: 'Continue →' }));
const previous = (user: User) => user.click(screen.getByRole('button', { name: '← Previous' }));
const press = (user: User, name: string) => user.click(screen.getByRole('button', { name }));

async function pick(user: User, label: string, option: string) {
  await user.click(screen.getByRole('combobox', { name: label }));
  await user.click(await screen.findByRole('option', { name: option }));
}

async function fill(user: User, label: RegExp, value: string) {
  const field = screen.getByLabelText(label);
  await user.clear(field);
  await user.click(field);
  await user.paste(value);
}

describe('TenantOnboardingPage (mock data)', () => {
  beforeEach(() => resetStore());

  it('keeps Continue off until the tenant has a name, and changes country, plan and details', async () => {
    const user = userEvent.setup({ delay: null });
    renderScreen('/tenants/new', <TenantOnboardingPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Add Tenant' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continue →' })).toBeDisabled();
    await fill(user, /Tenant Name/, 'Globex');
    await fill(user, /Tenant Identifier/, 'globex-id');
    await fill(user, /Tenant Address/, '1 Main Street');
    await fill(user, /Primary Admin/, 'Emily Carter');
    await pick(user, 'Country', 'Japan');
    await pick(user, 'Plan', 'Starter');
    expect(screen.getByLabelText(/Tenant Name/)).toHaveValue('Globex');
    expect(screen.getByLabelText(/Tenant Identifier/)).toHaveValue('globex-id');
    await next(user);
    // The workspace step offers the timezone that fits the chosen country.
    await next(user);
    expect(screen.getByRole('combobox', { name: 'Timezone' })).toHaveTextContent('Asia/Tokyo');
    await previous(user);
    expect(screen.getByLabelText(/Organization Name/)).toBeInTheDocument();
  });

  it('warns when adding an organization, workspace or channel without the required fields', async () => {
    const user = userEvent.setup({ delay: null });
    renderScreen('/tenants/new', <TenantOnboardingPage />);
    await fill(user, /Tenant Name/, 'Initech');
    await next(user);
    expect(screen.getByText('Initech')).toBeInTheDocument();
    await press(user, 'Add Organization');
    expect(await screen.findByText('Enter Organization Name first')).toBeInTheDocument();
    await next(user);
    await press(user, 'Add Workspace');
    expect(await screen.findByText('Enter Workspace Name first')).toBeInTheDocument();
    await next(user);
    await fill(user, /Instance Name/, 'Only a name');
    await press(user, 'Add Channel');
    expect(await screen.findByText('Enter Instance Name and Endpoint')).toBeInTheDocument();
    await next(user);
    expect(screen.getByText(/No organizations added yet/)).toBeInTheDocument();
    expect(screen.getByText('0 Org · 0 WS · 0 Channels')).toBeInTheDocument();
    await press(user, 'Create Tenant');
    expect(getState().tenants[0]?.name).toBe('Initech');
    expect(getState().tenants[0]?.key).toBe('initech');
    expect(getState().orgs.filter((o) => o.tenantId === getState().tenants[0]?.id)).toHaveLength(0);
  });

  it('adds, lists and removes organizations, workspaces and channels, then reviews the hierarchy', async () => {
    const user = userEvent.setup({ delay: null });
    renderScreen('/tenants/new', <TenantOnboardingPage />);
    await fill(user, /Tenant Name/, 'Hooli');
    await fill(user, /Primary Admin/, 'Gavin');
    await next(user);

    // Organizations: one added with the button, one added by moving on, one removed again.
    await fill(user, /Organization Name/, 'Hooli East');
    await fill(user, /^Identifier/, 'east-id');
    await fill(user, /Comments/, 'First unit');
    await press(user, 'Add Organization');
    const orgs = screen.getByRole('table', { name: 'Organizations' });
    expect(within(orgs).getByText('Hooli East')).toBeInTheDocument();
    expect(within(orgs).getByText('east-id')).toBeInTheDocument();
    expect(within(orgs).getByText('First unit')).toBeInTheDocument();
    await fill(user, /Organization Name/, 'Hooli West');
    await press(user, 'Add Organization');
    expect(within(screen.getByRole('table', { name: 'Organizations' })).getByText('—')).toBeInTheDocument();
    await fill(user, /Organization Name/, 'Hooli Temp');
    await press(user, 'Add Organization');
    await user.click(screen.getByRole('button', { name: 'Delete organization Hooli Temp' }));
    expect(screen.queryByText('Hooli Temp')).not.toBeInTheDocument();
    await next(user);

    // Workspaces: the first on the second organization, the second with the defaults.
    await pick(user, 'Organization', 'Hooli West');
    await fill(user, /Workspace Name/, 'Palo Alto');
    await fill(user, /City/, 'Palo Alto CA');
    await fill(user, /Support hours/, '');
    await press(user, 'Add Workspace');
    const workspaces = screen.getByRole('table', { name: 'Workspaces' });
    expect(within(workspaces).getByText('Palo Alto')).toBeInTheDocument();
    expect(within(workspaces).getByText('Palo Alto CA')).toBeInTheDocument();
    expect(within(workspaces).getByText('Hooli West')).toBeInTheDocument();
    expect(within(workspaces).getByText('09:00–18:00')).toBeInTheDocument();
    await pick(user, 'Timezone', 'Asia/Kolkata');
    await fill(user, /Workspace Name/, 'Remote Hub');
    await next(user); // adds the typed workspace
    await previous(user);
    expect(
      within(screen.getByRole('table', { name: 'Workspaces' })).getByText('Remote Hub'),
    ).toBeInTheDocument();
    expect(within(screen.getByRole('table', { name: 'Workspaces' })).getByText('—')).toBeInTheDocument();
    await next(user);

    // Channels.
    await pick(user, 'Workspace', 'Palo Alto');
    await pick(user, 'Channel Type', 'Email');
    await fill(user, /Instance Name/, 'Mail Support');
    await fill(user, /Endpoint/, 'help@hooli.test');
    await press(user, 'Add Channel');
    const channels = screen.getByRole('table', { name: 'Channels' });
    expect(within(channels).getByText('Mail Support')).toBeInTheDocument();
    expect(within(channels).getByText('help@hooli.test')).toBeInTheDocument();
    expect(within(channels).getByText('Email')).toBeInTheDocument();
    await fill(user, /Instance Name/, 'Chat Widget');
    await fill(user, /Endpoint/, 'hooli.test/chat');
    await next(user); // adds the typed channel
    expect(screen.getAllByText('Hooli')).toHaveLength(2);
    expect(screen.getByText('2 Org · 2 WS · 2 Channels')).toBeInTheDocument();
    expect(screen.getByText(/Gavin/)).toBeInTheDocument();
    expect(screen.getByText('Hooli West')).toBeInTheDocument();
    expect(screen.getByText('Mail Support')).toBeInTheDocument();
    expect(screen.getByText('(help@hooli.test)')).toBeInTheDocument();

    await press(user, 'Create Tenant');
    expect(await screen.findByTestId('where')).toHaveTextContent('/tenants');
    const state = getState();
    const tenant = state.tenants.find((t) => t.name === 'Hooli');
    expect(tenant?.admin).toBe('Gavin');
    expect(state.orgs.filter((o) => o.tenantId === tenant?.id).map((o) => o.name)).toEqual([
      'Hooli East',
      'Hooli West',
    ]);
    expect(state.channels.map((c) => c.name)).toEqual(
      expect.arrayContaining(['Mail Support', 'Chat Widget']),
    );
  });

  it('falls back to generic labels when what a row points at was removed', async () => {
    const user = userEvent.setup({ delay: null });
    renderScreen('/tenants/new', <TenantOnboardingPage />);
    await fill(user, /Tenant Name/, 'Pied Piper');
    await next(user);
    await fill(user, /Organization Name/, 'Only Org');
    await next(user);
    await fill(user, /Workspace Name/, 'Only WS');
    await next(user);
    await fill(user, /Instance Name/, 'Only Channel');
    await fill(user, /Endpoint/, '+1 555 0100');
    await press(user, 'Add Channel');
    // Remove the workspace on the previous step: its channel now has nowhere to point.
    await previous(user);
    await user.click(screen.getByRole('button', { name: 'Delete workspace Only WS' }));
    await previous(user);
    await user.click(screen.getByRole('button', { name: 'Delete organization Only Org' }));
    await next(user);
    await next(user);
    expect(
      within(screen.getByRole('table', { name: 'Channels' })).getByRole('cell', { name: 'Workspace' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete channel Only Channel' }));
    expect(screen.queryByRole('table', { name: 'Channels' })).not.toBeInTheDocument();
  });

  it('shows an organization with no workspace under it, and a workspace on another organization', async () => {
    const user = userEvent.setup({ delay: null });
    renderScreen('/tenants/new', <TenantOnboardingPage />);
    await fill(user, /Tenant Name/, 'Stark');
    await next(user);
    await fill(user, /Organization Name/, 'Alpha');
    await press(user, 'Add Organization');
    await fill(user, /Organization Name/, 'Beta');
    await next(user);
    await fill(user, /Workspace Name/, 'Beta WS');
    await pick(user, 'Organization', 'Beta');
    await press(user, 'Add Workspace');
    await next(user);
    await next(user);
    expect(screen.getByText('Alpha')).toBeInTheDocument();
    expect(screen.getByText('Beta WS')).toBeInTheDocument();
    expect(screen.getAllByText('ORG')).toHaveLength(2);
    expect(screen.getAllByText('WS')).toHaveLength(1);
  });

  it('names an organization or workspace that was removed after something was attached to it', async () => {
    const user = userEvent.setup({ delay: null });
    renderScreen('/tenants/new', <TenantOnboardingPage />);
    await fill(user, /Tenant Name/, 'Wayne');
    await next(user);
    await fill(user, /Organization Name/, 'Gotham');
    await next(user);
    await fill(user, /Workspace Name/, 'Tower');
    await next(user);
    await previous(user);
    await previous(user);
    await user.click(screen.getByRole('button', { name: 'Delete organization Gotham' }));
    await next(user);
    expect(
      within(screen.getByRole('table', { name: 'Workspaces' })).getByRole('cell', { name: 'Org' }),
    ).toBeInTheDocument();
  });
});
