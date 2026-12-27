import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REPLY_AFTER_MS } from '../features/live-chat/useLiveChat.ts';
import { renderScreen } from '../test/render.tsx';
import { ChatPage } from './ChatPage.tsx';

describe('Chat (mock live chat)', () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
  afterEach(() => vi.useRealTimers());

  it('lists the visitors, says the data is mock, and opens the first conversation', () => {
    renderScreen('/chat', <ChatPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Chat' })).toBeInTheDocument();
    expect(screen.getByText('Mock · not connected')).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Conversations' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(6);
    const thread = screen.getByRole('region', { name: 'Message thread with Sarah Jenkins' });
    expect(within(thread).getByText(/update my delivery pin code/)).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Unread 2' })).toBeInTheDocument();
  });

  it('filters by tab and search, and clears the unread count when a chat is opened', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderScreen('/chat', <ChatPage />);
    await user.click(screen.getByRole('tab', { name: 'Online 4' }));
    expect(within(screen.getByRole('list', { name: 'Conversations' })).getAllByRole('listitem')).toHaveLength(
      4,
    );
    await user.click(screen.getByRole('tab', { name: 'All 6' }));
    await user.type(screen.getByRole('searchbox', { name: 'Search chats' }), 'quick fix');
    expect(within(screen.getByRole('list', { name: 'Conversations' })).getAllByRole('listitem')).toHaveLength(
      1,
    );
    await user.clear(screen.getByRole('searchbox', { name: 'Search chats' }));
    await user.click(screen.getByRole('button', { name: /Daniel Okafor/ }));
    expect(screen.getByRole('tab', { name: 'Unread 1' })).toBeInTheDocument();
  });

  it('sends a message, shows the visitor typing, then the mock auto-reply', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderScreen('/chat', <ChatPage />);
    await user.type(
      screen.getByRole('textbox', { name: 'Message Sarah Jenkins' }),
      'Yes, the courier will call.',
    );
    await user.click(screen.getByRole('button', { name: 'Send message' }));
    const thread = screen.getByRole('region', { name: 'Message thread with Sarah Jenkins' });
    expect(within(thread).getByText('Yes, the courier will call.')).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(within(thread).getByText('Sarah Jenkins is typing')).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(REPLY_AFTER_MS);
    });
    expect(within(thread).getByText('Perfect, that works for me.')).toBeInTheDocument();
  });

  it('opens the details panel from the rail, adds a note and inserts a canned response', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderScreen('/chat', <ChatPage />);
    await user.click(screen.getByRole('button', { name: 'Open Details Panel' }));
    expect(screen.getByText('sarah.jenkins@example.com')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Notes & Canned Responses' }));
    await user.type(screen.getByRole('textbox', { name: 'Add a note' }), 'Call before 5pm');
    await user.click(screen.getByRole('button', { name: 'Add note' }));
    expect(screen.getByText('Call before 5pm')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Insert Lead Follow-up into composer' }));
    expect(screen.getByRole('textbox', { name: 'Message Sarah Jenkins' })).toHaveValue(
      'We have logged your request and our sales team will reach out within 24 hours.',
    );
  });

  it('resolves a chat and removes it from the list', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderScreen('/chat', <ChatPage />);
    await user.click(screen.getByRole('button', { name: 'More options' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Resolve chat' }));
    expect(screen.queryByRole('button', { name: /Sarah Jenkins/ })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Chat with Marcus Lee' })).toBeInTheDocument();
  });
});
