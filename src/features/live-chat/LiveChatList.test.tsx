import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { LiveChatList } from './LiveChatList.tsx';
import { MOCK_CONVERSATIONS } from './mock.ts';
import type { Conversation, Message } from './types.ts';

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

  it('keeps the list in the one tab panel, so there is no empty panel to Tab into', async () => {
    setup();
    expect(screen.getAllByRole('tabpanel')).toHaveLength(1);
    expect(screen.getByRole('tabpanel', { name: 'All 6' })).toContainElement(
      screen.getByRole('list', { name: 'Conversations' }),
    );
    await userEvent.click(screen.getByRole('tab', { name: 'Online 4' }));
    expect(screen.getAllByRole('tabpanel')).toHaveLength(1);
    expect(screen.getByRole('tabpanel', { name: 'Online 4' })).toContainElement(
      screen.getByRole('list', { name: 'Conversations' }),
    );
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

  describe('ticks and the sound switch', () => {
    const withLast = (message: Message): Conversation[] => [
      { ...MOCK_CONVERSATIONS[0]!, messages: [message] },
    ];
    const agent = (receipt?: Message['receipt']): Message => ({
      id: 'm',
      sender: 'agent',
      author: 'You',
      text: 'Hi',
      timestamp: '10:00 am',
      receipt,
    });

    it.each([
      ['sent', 'Sent'],
      ['delivered', 'Delivered'],
      ['read', 'Read'],
      [undefined, 'Delivered'],
    ] as const)('labels the tick of the last agent message %s as %s', (receipt, label) => {
      setup(withLast(agent(receipt)));
      expect(screen.getByText(label)).toBeInTheDocument();
    });

    it("shows no tick when the last message is the visitor's", () => {
      setup(withLast({ ...agent(), sender: 'visitor' }));
      expect(screen.queryByText('Delivered')).not.toBeInTheDocument();
    });

    it('shows no sound switch unless given one', () => {
      setup();
      expect(screen.queryByRole('button', { name: /message sound/ })).not.toBeInTheDocument();
    });

    it.each([
      [true, 'Mute message sound'],
      [false, 'Unmute message sound'],
    ])('shows the sound switch when on is %s, and toggles it', async (on, name) => {
      const toggle = vi.fn();
      render(
        <LiveChatList
          conversations={MOCK_CONVERSATIONS}
          selectedId="live-1"
          typing={{}}
          onSelect={vi.fn()}
          sound={{ on, toggle }}
        />,
      );
      const button = screen.getByRole('button', { name });
      expect(button).toHaveAttribute('aria-pressed', String(on));
      await userEvent.click(button);
      expect(toggle).toHaveBeenCalledTimes(1);
    });
  });

  it('puts the info icon inside the badge, with the detail in its tooltip', async () => {
    render(
      <LiveChatList
        conversations={[]}
        selectedId=""
        typing={{}}
        onSelect={vi.fn()}
        badge="Error"
        badgeTone="danger"
        badgeDetail="Connection: disconnected. Reason: closed (1006)"
      />,
    );
    const badge = screen.getByText('Error').closest('[data-slot="badge"]') as HTMLElement;
    expect(badge).toHaveAttribute('data-tone', 'danger');
    const info = screen.getByRole('button', { name: 'Connection details' });
    expect(badge.contains(info)).toBe(true);
    expect(badge).not.toHaveAttribute('title');
    await userEvent.hover(info);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Connection: disconnected. Reason: closed (1006)',
    );
  });

  it('shows no info icon without a detail', () => {
    setup();
    expect(screen.getByText('Mock · not connected')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Connection details' })).not.toBeInTheDocument();
  });
});
