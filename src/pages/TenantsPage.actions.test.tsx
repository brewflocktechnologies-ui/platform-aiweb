import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { getState, resetStore, update } from '../mock/store.ts';
import { renderScreen } from '../test/render.tsx';
import { TenantsPage } from './TenantsPage.tsx';

type User = ReturnType<typeof userEvent.setup>;

const table = () => screen.getByRole('table', { name: 'Tenants' });
const rowNames = () =>
  within(table())
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0]?.querySelector('strong')?.textContent);

async function choose(user: User, label: string, option: string) {
  await user.click(screen.getByRole('combobox', { name: label }));
  await user.click(await screen.findByRole('option', { name: option }));
}

describe('TenantsPage actions (mock data)', () => {
  beforeEach(() => resetStore());

  it('shows each tenant with its hierarchy counts and status', () => {
    renderScreen('/tenants', <TenantsPage />);
    const tesla = screen.getByRole('row', { name: /Tesla/ });
    expect(within(tesla).getByText('2 org · 3 ws · 3 ch')).toBeInTheDocument();
    expect(within(tesla).getByText('● Active')).toBeInTheDocument();
    expect(screen.getByText('Total: 3 results')).toBeInTheDocument();
    expect(screen.getByText('Page 1 of 1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Archived items (0)' })).toBeInTheDocument();
  });

  it('navigates to the wizard and to the archive', async () => {
    const user = userEvent.setup({ delay: null });
    renderScreen('/tenants', <TenantsPage />);
    await user.click(screen.getByRole('button', { name: 'Add Tenant' }));
    expect(screen.getByTestId('where')).toHaveTextContent('/tenants/new');
  });

  it('opens the archive from the page header', async () => {
    const user = userEvent.setup({ delay: null });
    renderScreen('/tenants', <TenantsPage />);
    await user.click(screen.getByRole('button', { name: /Archived items/ }));
    expect(screen.getByTestId('where')).toHaveTextContent('/archived');
  });

  it('filters by country and sorts by most organizations', async () => {
    const user = userEvent.setup({ delay: null });
    renderScreen('/tenants', <TenantsPage />);
    expect(rowNames()).toEqual(['Nova Health', 'SpaceX', 'Tesla']);
    await choose(user, 'Sort', 'Sort: Most orgs');
    expect(rowNames()[0]).toBe('Tesla');
    await choose(user, 'Sort', 'Sort: Name');
    expect(rowNames()[0]).toBe('Nova Health');

    await choose(user, 'Country', 'Singapore');
    expect(rowNames()).toEqual(['Nova Health']);
    await choose(user, 'Country', 'All country');
    expect(rowNames()).toHaveLength(3);
  });

  it('searches by key, region and id', async () => {
    const user = userEvent.setup({ delay: null });
    renderScreen('/tenants', <TenantsPage />);
    const search = screen.getByRole('searchbox', { name: 'Search tenants' });
    await user.type(search, 'nova-health');
    expect(rowNames()).toEqual(['Nova Health']);
    await user.clear(search);
    await user.type(search, 'united states');
    expect(rowNames()).toEqual(['SpaceX']);
    await user.clear(search);
    await user.type(search, 't_tesla');
    expect(rowNames()).toEqual(['Tesla']);
    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(rowNames()).toHaveLength(3);
  });

  it('filters by every status', async () => {
    const user = userEvent.setup({ delay: null });
    update((draft) => {
      draft.tenants = draft.tenants.map((t) =>
        t.id === 't_spacex' ? ({ ...t, status: 'Suspend' } as typeof t) : t,
      );
    });
    renderScreen('/tenants', <TenantsPage />);
    await user.click(screen.getByRole('button', { name: 'Suspend' }));
    expect(rowNames()).toEqual(['SpaceX']);
    expect(within(table()).getByText('● Suspend')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Inactive' }));
    expect(screen.getByText('No matching tenants.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Active' }));
    expect(rowNames()).toEqual(['Tesla']);
  });

  it('pages through more than eight tenants and returns to page one when filtering', async () => {
    const user = userEvent.setup({ delay: null });
    act(() =>
      update((draft) => {
        for (let i = 1; i <= 7; i += 1) {
          draft.tenants.push({
            id: `t_extra${i}`,
            name: `Extra ${i}`,
            key: `extra-${i}`,
            region: 'India',
            plan: 'Starter',
            admin: 'Pat',
            status: 'Active',
          });
        }
      }),
    );
    renderScreen('/tenants', <TenantsPage />);
    expect(screen.getByText('Total: 10 results')).toBeInTheDocument();
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
    expect(rowNames()).toHaveLength(8);
    await user.click(screen.getByRole('button', { name: 'Next →' }));
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();
    expect(rowNames()).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Trial' }));
    expect(screen.getByText('Page 1 of 1')).toBeInTheDocument();
    expect(rowNames()).toEqual(['Nova Health']);
    await user.click(screen.getByRole('button', { name: 'All' }));
    await user.click(screen.getByRole('button', { name: 'Next →' }));
    await choose(user, 'Country', 'India');
    expect(screen.getByText('Page 1 of 1')).toBeInTheDocument();
  });

  it('deactivates and re-activates a tenant from its menu', async () => {
    const user = userEvent.setup({ delay: null });
    renderScreen('/tenants', <TenantsPage />);
    await user.click(screen.getByRole('button', { name: 'More actions for Tesla' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Deactivate tenant' }));
    expect(await screen.findByText('Tesla is now Inactive')).toBeInTheDocument();
    expect(within(screen.getByRole('row', { name: /Tesla/ })).getByText('● Inactive')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'More actions for Tesla' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Activate tenant' }));
    expect(await screen.findByText('Tesla is now Active')).toBeInTheDocument();
    expect(getState().tenants.find((t) => t.id === 't_tesla')?.status).toBe('Active');
  });

  it('edits a tenant: name, region, plan and status', async () => {
    const user = userEvent.setup({ delay: null });
    renderScreen('/tenants', <TenantsPage />);
    await user.click(screen.getByRole('button', { name: 'Edit tenant SpaceX' }));
    const dialog = await screen.findByRole('dialog', { name: /Edit Tenant — SpaceX/ });
    const name = within(dialog).getByLabelText('Tenant Name');
    await user.clear(name);
    await user.type(name, 'SpaceY');
    const region = within(dialog).getByLabelText('Region');
    await user.clear(region);
    await user.type(region, 'Japan');
    await choose(user, 'Plan', 'Starter');
    await choose(user, 'Status', 'Suspend');
    await user.click(within(dialog).getByRole('button', { name: 'Save Tenant' }));
    expect(await screen.findByText('Tenant saved ✓')).toBeInTheDocument();
    const saved = getState().tenants.find((t) => t.id === 't_spacex');
    expect(saved).toMatchObject({ name: 'SpaceY', region: 'Japan', plan: 'Starter', status: 'Suspend' });
    expect(within(table()).getByText('● Suspend')).toBeInTheDocument();
  });

  it('keeps the old name and region when they are emptied, and cancelling changes nothing', async () => {
    const user = userEvent.setup({ delay: null });
    renderScreen('/tenants', <TenantsPage />);
    await user.click(screen.getByRole('button', { name: 'Edit tenant Nova Health' }));
    let dialog = await screen.findByRole('dialog', { name: /Edit Tenant/ });
    await user.clear(within(dialog).getByLabelText('Tenant Name'));
    await user.clear(within(dialog).getByLabelText('Region'));
    await user.click(within(dialog).getByRole('button', { name: 'Save Tenant' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: /Edit Tenant/ })).not.toBeInTheDocument(),
    );
    expect(getState().tenants.find((t) => t.id === 't_nova')).toMatchObject({
      name: 'Nova Health',
      region: 'Singapore',
    });

    await user.click(screen.getByRole('button', { name: 'Edit tenant Nova Health' }));
    dialog = await screen.findByRole('dialog', { name: /Edit Tenant/ });
    await user.type(within(dialog).getByLabelText('Tenant Name'), ' Changed');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: /Edit Tenant/ })).not.toBeInTheDocument(),
    );
    expect(getState().tenants.find((t) => t.id === 't_nova')?.name).toBe('Nova Health');
  });

  it('archives a tenant only after confirming, and cancel keeps it', async () => {
    const user = userEvent.setup({ delay: null });
    renderScreen('/tenants', <TenantsPage />);
    await user.click(screen.getByRole('button', { name: 'More actions for SpaceX' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Archive tenant' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText('Tenant: SpaceX')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(getState().tenants.map((t) => t.name)).toContain('SpaceX');

    await user.click(screen.getByRole('button', { name: 'More actions for SpaceX' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Archive tenant' }));
    await user.click(await screen.findByRole('button', { name: 'Archive Tenant' }));
    expect(await screen.findByText('Tenant moved to Archived items')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Archived items (1)' })).toBeInTheDocument();
    expect(rowNames()).toEqual(['Nova Health', 'Tesla']);
  });

  it('deselecting the active status chip shows all tenants again', async () => {
    const user = userEvent.setup({ delay: null });
    renderScreen('/tenants', <TenantsPage />);
    await user.click(screen.getByRole('button', { name: 'Trial' }));
    expect(rowNames()).toEqual(['Nova Health']);
    await user.click(screen.getByRole('button', { name: 'Trial' }));
    expect(rowNames()).toHaveLength(3);
  });

  it('shows a status the template does not know in the neutral tone', () => {
    act(() =>
      update((draft) => {
        draft.tenants = draft.tenants.map((t) =>
          t.id === 't_nova' ? ({ ...t, status: 'Pending' } as unknown as typeof t) : t,
        );
      }),
    );
    renderScreen('/tenants', <TenantsPage />);
    expect(within(table()).getByText('● Pending')).toBeInTheDocument();
  });

  it('closes the archive confirmation without a message when the tenant is already gone', async () => {
    const user = userEvent.setup({ delay: null });
    renderScreen('/tenants', <TenantsPage />);
    await user.click(screen.getByRole('button', { name: 'More actions for SpaceX' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Archive tenant' }));
    const dialog = await screen.findByRole('alertdialog');
    act(() =>
      update((draft) => {
        draft.tenants = draft.tenants.filter((t) => t.id !== 't_spacex');
      }),
    );
    await user.click(within(dialog).getByRole('button', { name: 'Archive Tenant' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(screen.queryByText('Tenant moved to Archived items')).not.toBeInTheDocument();
    expect(getState().archived).toHaveLength(0);
  });

  it('archives once when the confirm button is pressed twice', async () => {
    const user = userEvent.setup({ delay: null });
    renderScreen('/tenants', <TenantsPage />);
    await user.click(screen.getByRole('button', { name: 'More actions for SpaceX' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Archive tenant' }));
    await user.dblClick(await screen.findByRole('button', { name: 'Archive Tenant' }));
    expect(getState().archived).toHaveLength(1);
    expect(screen.getAllByText('Tenant moved to Archived items')).toHaveLength(1);
  });
});
