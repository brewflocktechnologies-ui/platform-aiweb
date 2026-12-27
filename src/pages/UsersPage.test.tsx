import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { getState, resetStore } from '../mock/store.ts';
import { renderScreen } from '../test/render.tsx';
import { AddUserPage } from './AddUserPage.tsx';
import { UsersPage } from './UsersPage.tsx';

describe('UsersPage', () => {
  beforeEach(resetStore);

  it('lists the users of the tenant with role, scope and status', () => {
    renderScreen('/users', <UsersPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Users — Tesla' })).toBeInTheDocument();
    expect(screen.getByText('mason@tesla.com')).toBeInTheDocument();
    expect(screen.getByText('Workspace Admin')).toBeInTheDocument();
    expect(screen.getAllByText('Active')).toHaveLength(4); // 3 badges and the segmented control
  });

  it('searches by role', async () => {
    renderScreen('/users', <UsersPage />);
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search user' }), 'org admin');
    expect(screen.getByText('Mason Brooks')).toBeInTheDocument();
    expect(screen.queryByText('Emily Carter')).not.toBeInTheDocument();
  });

  it('archives a user after a confirmation, and restores them', async () => {
    renderScreen('/users', <UsersPage />);
    const row = screen.getByText('Emily Carter').closest('tr')!;
    await userEvent.click(within(row).getByRole('button', { name: 'Delete user' }));
    const confirm = await screen.findByRole('alertdialog');
    expect(
      within(confirm).getByText('Tenant: Tesla · User: Emily Carter (Workspace Admin)'),
    ).toBeInTheDocument();
    await userEvent.click(within(confirm).getByRole('button', { name: 'Archive User' }));
    expect(getState().users.map((u) => u.id)).not.toContain('u3');
    expect(await screen.findByText('Emily Carter moved to Archived')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /^Archived/ }));
    const archivedRow = screen.getByText('Emily Carter').closest('tr')!;
    await userEvent.click(within(archivedRow).getByRole('button', { name: 'Restore' }));
    expect(getState().users.map((u) => u.id)).toContain('u3');
  });

  it('goes to the add and edit pages', async () => {
    renderScreen('/users', <UsersPage />);
    await userEvent.click(screen.getByRole('button', { name: /Add User/ }));
    expect(screen.getByTestId('where')).toHaveTextContent('/users/new');
  });

  it('opens the edit page of a row', async () => {
    renderScreen('/users', <UsersPage />);
    const row = screen.getByText('Mason Brooks').closest('tr')!;
    await userEvent.click(within(row).getByRole('button', { name: 'Edit user' }));
    expect(screen.getByTestId('where')).toHaveTextContent('/users/new?edit=u2');
  });
});

describe('AddUserPage', () => {
  beforeEach(resetStore);

  it('asks for name and email', async () => {
    renderScreen('/users/new', <AddUserPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Add User' }));
    expect(await screen.findByText('Name and email required')).toBeInTheDocument();
    expect(getState().users).toHaveLength(3);
  });

  it('adds a Support Agent scoped to a workspace, then returns to the list', async () => {
    renderScreen('/users/new', <AddUserPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Add User to Tesla' })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/^Full Name/), 'Daniel Hayes');
    await userEvent.type(screen.getByLabelText(/^Email/), 'daniel@tesla.com');
    await userEvent.click(screen.getByRole('button', { name: 'Add User' }));
    expect(getState().users.find((u) => u.email === 'daniel@tesla.com')).toMatchObject({
      tenantId: 't_tesla',
      role: 'Support Agent',
      scope: 'Bangalore',
      status: 'Active',
    });
    expect(getState().activity[0]).toMatchObject({
      action: 'User added',
      target: 'Daniel Hayes (Support Agent)',
    });
    expect(screen.getByTestId('where')).toHaveTextContent('/users');
  });

  it('edits an existing user from ?edit=', async () => {
    renderScreen('/users/new?edit=u2', <AddUserPage />, '/users/new');
    expect(screen.getByRole('heading', { level: 1, name: 'Edit User — Mason Brooks' })).toBeInTheDocument();
    const name = screen.getByLabelText(/^Full Name/);
    expect(name).toHaveValue('Mason Brooks');
    await userEvent.clear(name);
    await userEvent.type(name, 'Mason B. Brooks');
    await userEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    expect(getState().users.find((u) => u.id === 'u2')).toMatchObject({
      name: 'Mason B. Brooks',
      role: 'Org Admin',
    });
    expect(getState().users).toHaveLength(3);
  });

  it('shows the scope fields that fit the role', () => {
    renderScreen('/users/new?edit=u1', <AddUserPage />, '/users/new');
    expect(screen.getByText(/Full access across all Organizations/)).toBeInTheDocument();
    expect(screen.queryByText('Workspace *')).not.toBeInTheDocument();
  });
});
