import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { getState, resetStore } from '../mock/store.ts';
import { renderScreen } from '../test/render.tsx';
import { OrgsPage } from './OrgsPage.tsx';

describe('OrgsPage', () => {
  beforeEach(resetStore);

  it('lists the organizations of the selected tenant only', () => {
    renderScreen('/orgs', <OrgsPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Organizations — Tesla' })).toBeInTheDocument();
    expect(screen.getByText('Tesla India')).toBeInTheDocument();
    expect(screen.getByText('Tesla UK')).toBeInTheDocument();
    expect(screen.queryByText('Starlink')).not.toBeInTheDocument();
    expect(screen.getByText('Total: 2 results')).toBeInTheDocument();
  });

  it('searches by name', async () => {
    renderScreen('/orgs', <OrgsPage />);
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search organization' }), 'uk');
    expect(screen.queryByText('Tesla India')).not.toBeInTheDocument();
    expect(screen.getByText('Tesla UK')).toBeInTheDocument();
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search organization' }), 'zzz');
    expect(screen.getByText('No matching organizations.')).toBeInTheDocument();
  });

  it('adds an organization with the tenant region and logs it', async () => {
    renderScreen('/orgs', <OrgsPage />);
    await userEvent.click(screen.getByRole('button', { name: /Add Organization/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Add Organization — Tesla' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save Organization' }));
    expect(await screen.findByText('Enter Organization Name')).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText(/^Organization Name/), 'Tesla Japan');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save Organization' }));
    expect(getState().orgs.find((o) => o.name === 'Tesla Japan')).toMatchObject({
      tenantId: 't_tesla',
      region: 'India',
    });
    expect(getState().activity[0]).toMatchObject({ action: 'Organization added', target: 'Tesla Japan' });
    expect(await screen.findByText('1 organization added')).toBeInTheDocument();
    expect(screen.getByText('Tesla Japan')).toBeInTheDocument();
  });

  it('edits an organization', async () => {
    renderScreen('/orgs', <OrgsPage />);
    const row = screen.getByText('Tesla UK').closest('tr')!;
    await userEvent.click(within(row).getByRole('button', { name: 'Edit organization' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit Organization — Tesla UK' });
    const name = within(dialog).getByLabelText('Organization Name');
    await userEvent.clear(name);
    await userEvent.type(name, 'Tesla Britain');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save Organization' }));
    expect(getState().orgs.some((o) => o.name === 'Tesla Britain')).toBe(true);
    expect(await screen.findByText('Organization saved ✓')).toBeInTheDocument();
  });

  it('archives an organization after a confirmation, and restores it from Archived', async () => {
    renderScreen('/orgs', <OrgsPage />);
    const row = screen.getByText('Tesla UK').closest('tr')!;
    await userEvent.click(within(row).getByRole('button', { name: 'Delete organization' }));
    const confirm = await screen.findByRole('alertdialog');
    expect(within(confirm).getByText('Tenant: Tesla · Organization: Tesla UK')).toBeInTheDocument();
    await userEvent.click(within(confirm).getByRole('button', { name: 'Archive Organization' }));
    expect(getState().orgs.map((o) => o.id)).not.toContain('o_uk');
    expect(getState().archived[0]).toMatchObject({ kind: 'org', label: 'Tesla UK' });
    expect(getState().activity[0]?.action).toBe('Archived organization');

    await userEvent.click(screen.getByRole('button', { name: /^Archived/ }));
    const archivedRow = screen.getByText('Tesla UK').closest('tr')!;
    await userEvent.click(within(archivedRow).getByRole('button', { name: 'Restore' }));
    expect(getState().orgs.map((o) => o.id)).toContain('o_uk');
    expect(getState().archived).toHaveLength(0);
  });

  it('opens the workspaces of an organization from its row', async () => {
    renderScreen('/orgs', <OrgsPage />);
    await userEvent.click(screen.getByRole('button', { name: /Tesla India/ }));
    expect(screen.getByTestId('where')).toHaveTextContent('/workspaces?org=o_in');
  });
});
