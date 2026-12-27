import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { Toaster, ToastProvider } from '@brewflocktechnologies-ui/react-components';
import { beforeEach, describe, expect, it } from 'vitest';
import { archiveChannel } from '../features/channels/channels.ts';
import { getState, resetStore } from '../mock/store.ts';
import { AuditPage } from './AuditPage.tsx';
import { ChannelsCataloguePage } from './ChannelsCataloguePage.tsx';
import { ChannelWizardPage } from './ChannelWizardPage.tsx';
import { TenantChannelsPage } from './TenantChannelsPage.tsx';

function Where() {
  const { pathname, search } = useLocation();
  return <output data-testid="where">{pathname + search}</output>;
}

// The pages alone, in the providers the shell gives them (the shell renders no Toaster: see the report).
const renderAt = (path: string) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <ToastProvider>
          <Routes>
            <Route path="/tenant-channels" element={<TenantChannelsPage />} />
            <Route path="/channels/new" element={<ChannelWizardPage />} />
            <Route path="/channels" element={<ChannelsCataloguePage />} />
            <Route path="/audit" element={<AuditPage />} />
          </Routes>
          <Where />
          <Toaster label="Notifications" closeLabel="Dismiss" />
        </ToastProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  resetStore();
  sessionStorage.setItem(
    'aiweb.session',
    JSON.stringify({ name: 'Alex Morgan', email: 'a@b.c', role: 'Tenant Owner' }),
  );
});

describe('Tenant channels', () => {
  it('lists the selected tenant channels, filters by search and shows the empty state', async () => {
    renderAt('/tenant-channels');
    expect(await screen.findByRole('heading', { level: 1, name: 'Channels — Tesla' })).toBeInTheDocument();
    const table = screen.getByRole('table', { name: 'Channels' });
    expect(within(table).getByText('WhatsApp #1')).toBeInTheDocument();
    expect(screen.getByText('Total: 3 results')).toBeInTheDocument();
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search channel' }), 'zzz');
    expect(screen.getByText('No matching channels.')).toBeInTheDocument();
  });

  it('adds a channel with the dialog, shows it, toasts and writes the audit line', async () => {
    renderAt('/tenant-channels');
    await userEvent.click(await screen.findByRole('button', { name: 'Add Channel' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add Channel — Tesla' });
    // Empty save is refused, as in the template.
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save Channel' }));
    expect(await screen.findByText('Instance Name and Endpoint required')).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText('Instance Name *'), 'Sales Line');
    await userEvent.type(within(dialog).getByLabelText('Endpoint *'), '+91 80 4000 7777');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save Channel' }));
    expect(await screen.findByText('1 channel added ✓')).toBeInTheDocument();
    expect(
      within(screen.getByRole('table', { name: 'Channels' })).getByText('Sales Line'),
    ).toBeInTheDocument();
    expect(getState().activity[0]).toMatchObject({
      action: 'Channel connected',
      target: 'Tesla › Tesla India › Bangalore › Sales Line',
    });
  });

  it('edits a channel', async () => {
    renderAt('/tenant-channels');
    await userEvent.click(await screen.findByRole('button', { name: 'Edit channel Web Chat' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit Channel — Web Chat' });
    const name = within(dialog).getByLabelText('Instance Name');
    await userEvent.clear(name);
    await userEvent.type(name, 'Site Chat');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save Changes' }));
    expect(await screen.findByText('Channel saved ✓')).toBeInTheDocument();
    expect(getState().channels.find((c) => c.id === 'c1')?.name).toBe('Site Chat');
    expect(getState().activity[0]?.action).toBe('Channel updated');
  });

  it('archives a channel, lists it under Archived and restores it', async () => {
    renderAt('/tenant-channels');
    await userEvent.click(await screen.findByRole('button', { name: 'Delete channel Support Email' }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Archive Channel?' });
    await userEvent.click(within(confirm).getByRole('button', { name: 'Archive Channel' }));
    expect(await screen.findByText('Support Email moved to Archived')).toBeInTheDocument();
    expect(getState().channels.some((c) => c.id === 'c3')).toBe(false);
    expect(getState().archived[0]?.kind).toBe('channel');
    expect(getState().activity[0]).toMatchObject({ action: 'Archived channel', target: 'Support Email' });

    await userEvent.click(screen.getByRole('button', { name: /^Archived/ }));
    const archived = screen.getByRole('table', { name: 'Archived channels' });
    await userEvent.click(within(archived).getByRole('button', { name: 'Restore' }));
    expect(getState().channels.some((c) => c.id === 'c3')).toBe(true);
  });

  it('goes to the wizard keeping the scope', async () => {
    renderAt('/tenant-channels?org=o_in&ws=w_blr');
    await userEvent.click(await screen.findByRole('button', { name: 'Connect Channel' }));
    expect(await screen.findByTestId('where')).toHaveTextContent(
      '/channels/new?tenant=t_tesla&org=o_in&ws=w_blr',
    );
  });
});

describe('Channel wizard', () => {
  it('runs the three steps and activates the channel', async () => {
    renderAt('/channels/new?org=o_in&ws=w_chn');
    expect(
      await screen.findByRole('heading', { name: 'Select Target Workspace & Channel Type' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Tesla › Tesla India › Chennai')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: /Email/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Continue →' }));

    expect(await screen.findByRole('heading', { name: 'Configure Email' })).toBeInTheDocument();
    const name = screen.getByLabelText('Instance Name *');
    await userEvent.clear(name);
    await userEvent.type(name, 'Billing Mail');
    const endpoint = screen.getByLabelText('Endpoint / Handle / Number *');
    await userEvent.clear(endpoint);
    await userEvent.type(endpoint, 'billing@tesla.in');
    await userEvent.click(screen.getByRole('button', { name: 'Verify →' }));

    expect(await screen.findByText('Connection Check Passed (200 OK · 28ms)')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Activate Channel ✓' }));

    expect(await screen.findByText('Channel activated')).toBeInTheDocument();
    expect(screen.getByTestId('where')).toHaveTextContent('/tenant-channels?org=o_in&ws=w_chn');
    expect(getState().channels.at(-1)).toMatchObject({ name: 'Billing Mail', type: 'Email', wsId: 'w_chn' });
    expect(getState().activity[0]).toMatchObject({
      action: 'Channel connected',
      target: 'Tesla › Tesla India › Chennai › Billing Mail',
    });
    expect(screen.getByRole('heading', { level: 1, name: 'Channels — Chennai' })).toBeInTheDocument();
  });

  it('does not leave step 2 with an empty name', async () => {
    renderAt('/channels/new');
    await userEvent.click(await screen.findByRole('button', { name: 'Continue →' }));
    await userEvent.clear(await screen.findByLabelText('Instance Name *'));
    expect(screen.getByRole('button', { name: 'Verify →' })).toBeDisabled();
  });
});

describe('Channels catalogue', () => {
  it('shows the four channel types', async () => {
    renderAt('/channels');
    expect(await screen.findByRole('heading', { level: 1, name: 'Channels' })).toBeInTheDocument();
    for (const type of ['Web Chat', 'Email', 'WhatsApp', 'Instagram']) {
      expect(screen.getByRole('heading', { level: 2, name: type })).toBeInTheDocument();
    }
  });
});

describe('Audit trail', () => {
  it('shows the entries, searches them and shows a new line after a change', async () => {
    renderAt('/audit');
    expect(await screen.findByRole('heading', { level: 1, name: 'Audit Trail' })).toBeInTheDocument();
    expect(screen.getByText('Tenant onboarded')).toBeInTheDocument();
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search audit trail' }), 'workspace');
    expect(screen.queryByText('Tenant onboarded')).not.toBeInTheDocument();
    expect(screen.getByText('Workspace added')).toBeInTheDocument();
  });

  it('lists the line a channel change adds', async () => {
    archiveChannel('c1');
    renderAt('/audit');
    expect(await screen.findByText('Archived channel')).toBeInTheDocument();
    expect(screen.getByText('Web Chat')).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(1 + 4);
  });
});
