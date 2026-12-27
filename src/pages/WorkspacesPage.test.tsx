import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { getState, resetStore } from '../mock/store.ts';
import { renderScreen } from '../test/render.tsx';
import { WorkspacesPage } from './WorkspacesPage.tsx';

describe('WorkspacesPage', () => {
  beforeEach(resetStore);

  it('lists the workspaces of the tenant, with timezone and hours', () => {
    renderScreen('/workspaces', <WorkspacesPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Workspaces — Tesla' })).toBeInTheDocument();
    expect(screen.getByText('Bangalore')).toBeInTheDocument();
    expect(screen.getByText('London Care')).toBeInTheDocument();
    expect(screen.getAllByText('09:00–18:00 IST')).toHaveLength(2);
    expect(screen.getByText('Total: 3 results')).toBeInTheDocument();
  });

  it('is scoped to one organization by ?org=', () => {
    renderScreen('/workspaces?org=o_uk', <WorkspacesPage />, '/workspaces');
    expect(screen.getByRole('heading', { level: 1, name: 'Workspaces — Tesla UK' })).toBeInTheDocument();
    expect(screen.getByText('London Care')).toBeInTheDocument();
    expect(screen.queryByText('Bangalore')).not.toBeInTheDocument();
  });

  it('searches by name, city or timezone', async () => {
    renderScreen('/workspaces', <WorkspacesPage />);
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search workspace' }), 'europe');
    expect(screen.getByText('London Care')).toBeInTheDocument();
    expect(screen.queryByText('Chennai')).not.toBeInTheDocument();
  });

  it('adds a workspace to the first organization', async () => {
    renderScreen('/workspaces', <WorkspacesPage />);
    await userEvent.click(screen.getByRole('button', { name: /Add Workspace/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Add Workspace — Tesla' });
    await userEvent.type(within(dialog).getByLabelText(/^Workspace Name/), 'Hyderabad Care');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save Workspace' }));
    expect(getState().workspaces.find((w) => w.name === 'Hyderabad Care')).toMatchObject({
      orgId: 'o_in',
      city: 'Hyderabad',
      tz: 'Asia/Kolkata',
      hours: '09:00–18:00 IST',
    });
    expect(await screen.findByText('1 workspace added')).toBeInTheDocument();
  });

  it('asks for a name before saving', async () => {
    renderScreen('/workspaces', <WorkspacesPage />);
    await userEvent.click(screen.getByRole('button', { name: /Add Workspace/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Add Workspace — Tesla' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save Workspace' }));
    expect(await screen.findByText('Enter Workspace Name')).toBeInTheDocument();
    expect(getState().workspaces).toHaveLength(3);
  });

  it('edits a workspace', async () => {
    renderScreen('/workspaces', <WorkspacesPage />);
    const row = screen.getByRole('row', { name: /Chennai/ });
    await userEvent.click(within(row).getByRole('button', { name: 'Edit workspace' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit Workspace — Chennai' });
    const hours = within(dialog).getByLabelText('Support hours');
    await userEvent.clear(hours);
    await userEvent.type(hours, '08:00–20:00 IST');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save Workspace' }));
    expect(getState().workspaces.find((w) => w.id === 'w_chn')?.hours).toBe('08:00–20:00 IST');
    expect(await screen.findByText('Workspace saved ✓')).toBeInTheDocument();
  });

  it('archives a workspace and restores it', async () => {
    renderScreen('/workspaces', <WorkspacesPage />);
    const row = screen.getByRole('row', { name: /Chennai/ });
    await userEvent.click(within(row).getByRole('button', { name: 'Delete workspace' }));
    const confirm = await screen.findByRole('alertdialog');
    await userEvent.click(within(confirm).getByRole('button', { name: 'Archive Workspace' }));
    expect(getState().workspaces.map((w) => w.id)).not.toContain('w_chn');
    expect(getState().archived[0]).toMatchObject({ kind: 'workspace', label: 'Chennai' });

    await userEvent.click(screen.getByRole('button', { name: /^Archived/ }));
    const archivedRow = screen.getByRole('row', { name: /Chennai/ });
    await userEvent.click(within(archivedRow).getByRole('button', { name: 'Restore' }));
    expect(getState().workspaces.map((w) => w.id)).toContain('w_chn');
  });
});
