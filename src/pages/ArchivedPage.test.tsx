import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { getState, resetStore, update, type Archived } from '../mock/store.ts';
import { renderScreen } from '../test/render.tsx';
import { ArchivedPage } from './ArchivedPage.tsx';

const seed = () => getState();

function archiveSome() {
  const s = seed();
  const entries: Archived[] = [
    {
      id: 'a1',
      kind: 'tenant',
      label: 'Old Tenant',
      detail: 'Platform',
      archivedAt: 'just now',
      item: s.tenants[0]!,
    },
    { id: 'a2', kind: 'org', label: 'Old Org', detail: 'Tesla', archivedAt: '1h ago', item: s.orgs[0]! },
    {
      id: 'a3',
      kind: 'workspace',
      label: 'Old Workspace',
      detail: 'Tesla › India',
      archivedAt: '2h ago',
      item: s.workspaces[0]!,
    },
    {
      id: 'a4',
      kind: 'channel',
      label: 'Old Channel',
      detail: 'Bangalore',
      archivedAt: '3h ago',
      item: s.channels[0]!,
    },
    { id: 'a5', kind: 'user', label: 'Old User', detail: 'Tesla', archivedAt: '4h ago', item: s.users[0]! },
    {
      id: 'a6',
      kind: 'agent',
      label: 'Old Agent',
      detail: 'Tesla',
      archivedAt: '5h ago',
      item: s.agents[0]!,
    },
  ];
  act(() =>
    update((draft) => {
      draft.archived = entries;
    }),
  );
}

describe('ArchivedPage (mock data)', () => {
  beforeEach(() => resetStore());

  it('says there are no deleted items when the archive is empty', () => {
    renderScreen('/archived', <ArchivedPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Archived Items' })).toBeInTheDocument();
    expect(screen.getByText('No deleted items.')).toBeInTheDocument();
  });

  it('lists each archived item with a readable type, its original path and when it was archived', () => {
    archiveSome();
    renderScreen('/archived', <ArchivedPage />);
    const table = screen.getByRole('table', { name: 'Archived items' });
    const types = ['Tenant', 'Organization', 'Workspace', 'Channel', 'User', 'AI Agent'];
    types.forEach((type, i) => {
      const row = within(table).getAllByRole('row')[i + 1]!;
      expect(within(row).getByText(type)).toBeInTheDocument();
    });
    expect(within(table).getByText('Tesla › India')).toBeInTheDocument();
    expect(within(table).getByText('5h ago')).toBeInTheDocument();
  });

  it('restores an item and says so, for every kind of item', async () => {
    const user = userEvent.setup({ delay: null });
    archiveSome();
    renderScreen('/archived', <ArchivedPage />);
    const before = {
      orgs: seed().orgs.length,
      workspaces: seed().workspaces.length,
      channels: seed().channels.length,
      users: seed().users.length,
      agents: seed().agents.length,
    };
    for (const label of ['Old Tenant', 'Old Org', 'Old Workspace', 'Old Channel', 'Old User', 'Old Agent']) {
      await user.click(screen.getByRole('button', { name: `Restore ${label}` }));
      expect(await screen.findByText(`Restored ${label}`)).toBeInTheDocument();
    }
    expect(getState().archived).toHaveLength(0);
    expect(getState().orgs).toHaveLength(before.orgs + 1);
    expect(getState().workspaces).toHaveLength(before.workspaces + 1);
    expect(getState().channels).toHaveLength(before.channels + 1);
    expect(getState().users).toHaveLength(before.users + 1);
    expect(getState().agents).toHaveLength(before.agents + 1);
    expect(screen.getByText('No deleted items.')).toBeInTheDocument();
  });

  it('keeps an item when the permanent delete is cancelled, and removes it once confirmed', async () => {
    const user = userEvent.setup({ delay: null });
    archiveSome();
    renderScreen('/archived', <ArchivedPage />);
    await user.click(screen.getByRole('button', { name: 'Delete Old Workspace permanently' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText('Workspace: Old Workspace')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(getState().archived).toHaveLength(6);

    await user.click(screen.getByRole('button', { name: 'Delete Old Workspace permanently' }));
    await user.click(await screen.findByRole('button', { name: 'Delete Permanently' }));
    expect(await screen.findByText('Old Workspace permanently deleted')).toBeInTheDocument();
    expect(getState().archived.map((a) => a.label)).not.toContain('Old Workspace');
    expect(screen.queryByRole('button', { name: 'Restore Old Workspace' })).not.toBeInTheDocument();
  });

  it('deletes once when the confirm button is pressed twice', async () => {
    const user = userEvent.setup({ delay: null });
    archiveSome();
    renderScreen('/archived', <ArchivedPage />);
    await user.click(screen.getByRole('button', { name: 'Delete Old Org permanently' }));
    await user.dblClick(await screen.findByRole('button', { name: 'Delete Permanently' }));
    expect(getState().archived.map((a) => a.label)).not.toContain('Old Org');
    expect(getState().archived).toHaveLength(5);
    expect(screen.getAllByText('Old Org permanently deleted')).toHaveLength(1);
  });
});
