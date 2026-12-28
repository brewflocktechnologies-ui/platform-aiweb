import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { LiveChatList } from './LiveChatList.tsx';
import { MOCK_CONVERSATIONS } from './mock.ts';
import type { Conversation } from './types.ts';

function setup(conversations: Conversation[] = MOCK_CONVERSATIONS, typing: Record<string, boolean> = {}) {
  const onSelect = vi.fn();
  render(
    <LiveChatList conversations={conversations} selectedId="live-1" typing={typing} onSelect={onSelect} />,
  );
  return onSelect;
}
const items = () => within(screen.getByRole('list', { name: 'Conversations' })).getAllByRole('listitem');

describe('LiveChatList', () => {
  it('says the data is mock, counts the tabs and lists the visitors', () => {
    setup();
    expect(screen.getByText('Mock · not connected')).toBeInTheDocument();
    expect(screen.getByText('4 online')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'All 6' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Unread 2' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Online 4' })).toBeInTheDocument();
    expect(items()).toHaveLength(6);
  });

  it('filters by the unread and online tabs', async () => {
    setup();
    await userEvent.click(screen.getByRole('tab', { name: 'Unread 2' }));
    expect(items()).toHaveLength(2);
    await userEvent.click(screen.getByRole('tab', { name: 'Online 4' }));
    expect(items()).toHaveLength(4);
  });

  it('searches names and last messages, and shows an empty state', async () => {
    setup();
    const box = screen.getByRole('searchbox', { name: 'Search chats' });
    await userEvent.type(box, 'okafor');
    expect(items()).toHaveLength(1);
    await userEvent.clear(box);
    await userEvent.type(box, 'volume pricing');
    expect(items()).toHaveLength(1);
    await userEvent.clear(box);
    await userEvent.type(box, 'zzzz');
    expect(screen.getByText('No chats match your filter.')).toBeInTheDocument();
    await userEvent.type(box, 'z');
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(items()).toHaveLength(6);
  });

  it('tells the agent when there are no visitors at all', () => {
    setup([]);
    expect(screen.getByText('Waiting for visitors to start a chat.')).toBeInTheDocument();
  });

  it('handles a chat without messages and shows typing', () => {
    setup(MOCK_CONVERSATIONS, { 'live-1': true });
    expect(screen.getByText('No messages yet')).toBeInTheDocument();
    expect(screen.getByText(/typing/)).toBeInTheDocument();
  });

  it('selects the clicked chat', async () => {
    const onSelect = setup();
    await userEvent.click(screen.getByRole('button', { name: /Daniel Okafor/ }));
    expect(onSelect).toHaveBeenCalledWith('live-4');
  });

  it('shows the badge it is given instead of the mock one', () => {
    render(
      <LiveChatList
        conversations={[]}
        selectedId=""
        typing={{}}
        onSelect={vi.fn()}
        badge="Live � platform-core"
        badgeTone="success"
      />,
    );
    expect(screen.getByText('Live � platform-core')).toBeInTheDocument();
    expect(screen.queryByText('Mock � not connected')).not.toBeInTheDocument();
  });
});
