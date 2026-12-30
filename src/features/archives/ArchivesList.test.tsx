import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ArchivesList } from './ArchivesList.tsx';
import { MOCK_ARCHIVED_CHATS } from './mock.ts';

const setup = (selectedId = 'chat-5', chats = MOCK_ARCHIVED_CHATS) => {
  const onSelect = vi.fn();
  render(<ArchivesList chats={chats} selectedId={selectedId} onSelect={onSelect} totalCount={1328} />);
  return onSelect;
};
const rows = () => within(screen.getByRole('list', { name: 'Archived chats' })).getAllByRole('listitem');

describe('ArchivesList', () => {
  it('lists chats newest first with the total, and marks the selected one', () => {
    setup();
    expect(screen.getByText('1,328 chats')).toBeInTheDocument();
    expect(rows()).toHaveLength(6);
    expect(within(rows()[0]!).getByRole('button')).toHaveTextContent('Test 10.11');
    const current = rows().filter((li) => li.querySelector('[aria-current="true"]'));
    expect(current).toHaveLength(1);
    expect(current[0]).toHaveTextContent('botengine-transfer');
  });

  it('shows tags and a closed marker only for tagged chats', () => {
    setup();
    expect(screen.getAllByRole('img', { name: 'Closed' })).toHaveLength(2);
  });

  it('reports the chat that is clicked', async () => {
    const onSelect = setup();
    await userEvent.click(within(rows()[2]!).getByRole('button'));
    expect(onSelect).toHaveBeenCalledWith('chat-4');
  });

  it('searches, shows the empty state, and clears the search', async () => {
    setup();
    const box = screen.getByRole('searchbox', { name: 'Search in archives' });
    await userEvent.type(box, 'nothing-matches');
    expect(screen.getByText('No archived chats match your filter.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(rows()).toHaveLength(6);
  });

  it('filters by tag, can pick all chats again, and clears with the Clear button', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Add filter' }));
    await userEvent.click(await screen.findByRole('button', { name: 'lead' }));
    expect(rows()).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Filter: lead' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(rows()).toHaveLength(6);
    await userEvent.click(screen.getByRole('button', { name: 'Add filter' }));
    await userEvent.click(await screen.findByRole('button', { name: 'botengine-transfer' }));
    expect(rows()).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Filter: botengine-transfer' }));
    await userEvent.click(await screen.findByRole('button', { name: 'All chats' }));
    expect(rows()).toHaveLength(6);
  });

  it('sorts oldest first and back to newest', async () => {
    setup();
    await userEvent.click(screen.getByRole('button', { name: 'Sort chats: Newest' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Oldest' }));
    expect(screen.getByRole('button', { name: 'Sort chats: Oldest' })).toBeInTheDocument();
    expect(within(rows()[0]!).getByRole('button')).toHaveTextContent('Visitor');
    await userEvent.click(screen.getByRole('button', { name: 'Sort chats: Oldest' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Newest' }));
    expect(screen.getByRole('button', { name: 'Sort chats: Newest' })).toBeInTheDocument();
  });

  it('shows the empty state for no chats', () => {
    setup('x', []);
    expect(screen.getByText('No archived chats match your filter.')).toBeInTheDocument();
  });

  describe('live (platform-core) mode', () => {
    const live = (over: Partial<NonNullable<React.ComponentProps<typeof ArchivesList>['live']>> = {}) => ({
      loading: false,
      error: '',
      hasMore: false,
      onLoadMore: vi.fn(),
      onRefresh: vi.fn(),
      ...over,
    });
    const show = (
      l: ReturnType<typeof live>,
      chats: typeof MOCK_ARCHIVED_CHATS = MOCK_ARCHIVED_CHATS,
      total = chats.length,
    ) =>
      render(
        <ArchivesList chats={chats} selectedId="chat-5" onSelect={vi.fn()} totalCount={total} live={l} />,
      );

    it('says how many are loaded, with a plus when there are more', () => {
      const { unmount } = show(live({ hasMore: true }), MOCK_ARCHIVED_CHATS, 20);
      expect(screen.getByText('20+ chats loaded')).toBeInTheDocument();
      unmount();
      show(live(), MOCK_ARCHIVED_CHATS, 1234);
      expect(screen.getByText('1,234 chats loaded')).toBeInTheDocument();
    });

    it('offers no tag filter, and says the search covers what is loaded', () => {
      show(live());
      expect(screen.queryByRole('button', { name: 'Add filter' })).not.toBeInTheDocument();
      expect(screen.getByText('Searches the chats loaded so far.')).toBeInTheDocument();
    });

    it('refreshes from the header button, which is disabled while loading', async () => {
      const l = live();
      const { unmount } = show(l);
      await userEvent.click(screen.getByRole('button', { name: 'Refresh archive' }));
      expect(l.onRefresh).toHaveBeenCalledTimes(1);
      unmount();
      show(live({ loading: true }));
      expect(screen.getByRole('button', { name: 'Refresh archive' })).toBeDisabled();
    });

    it('loads more when there are more, and not while loading or after an error', async () => {
      const l = live({ hasMore: true });
      const { unmount } = show(l);
      await userEvent.click(screen.getByRole('button', { name: 'Load more' }));
      expect(l.onLoadMore).toHaveBeenCalledTimes(1);
      unmount();
      const loading = show(live({ hasMore: true, loading: true }));
      expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
      expect(screen.getByText('Loading…')).toBeInTheDocument();
      loading.unmount();
      show(live({ hasMore: true, error: 'boom' }));
      expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
    });

    it('shows no Load more when there is nothing more', () => {
      show(live());
      expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
    });

    it('shows an error with a Retry that refreshes', async () => {
      const l = live({ error: 'No answer from platform-core: is the stack running?' });
      show(l);
      expect(screen.getByRole('alert')).toHaveTextContent('No answer from platform-core');
      await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
      expect(l.onRefresh).toHaveBeenCalledTimes(1);
    });

    it('says there are no closed chats yet, not that a filter hides them', () => {
      show(live(), []);
      expect(screen.getByText(/No closed chats yet/)).toBeInTheDocument();
    });

    it('says nothing matches when chats are loaded but the search finds none, or after an error', async () => {
      const { unmount } = show(live());
      await userEvent.type(screen.getByRole('searchbox', { name: 'Search in archives' }), 'xyz-no-match');
      expect(screen.getByText('No archived chats match your filter.')).toBeInTheDocument();
      unmount();
      show(live({ error: 'boom' }), []);
      expect(screen.getByText('No archived chats match your filter.')).toBeInTheDocument();
    });

    it('does not say the list is empty while it is loading', () => {
      show(live({ loading: true }), []);
      expect(screen.queryByText(/No closed chats yet/)).not.toBeInTheDocument();
      expect(screen.queryByText('No archived chats match your filter.')).not.toBeInTheDocument();
    });
  });
});
