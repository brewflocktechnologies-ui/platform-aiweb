import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ArchivesTranscript } from './ArchivesTranscript.tsx';
import { MOCK_ARCHIVED_CHATS } from './mock.ts';
import type { ArchivedChat } from './types.ts';

const chatById = (id: string) => MOCK_ARCHIVED_CHATS.find((c) => c.id === id)!;

function setup(chat: ArchivedChat, live = false) {
  const handlers = { onNavigate: vi.fn(), onAddTag: vi.fn(), onRemoveTag: vi.fn(), onRetry: vi.fn() };
  const onRetry = vi.fn();
  render(<ArchivesTranscript chat={chat} {...handlers} live={live} onRetry={onRetry} />);
  Object.assign(handlers, { onRetry });
  return handlers;
}

describe('ArchivesTranscript', () => {
  afterEach(() => vi.restoreAllMocks());

  it('shows the header and visitor and agent messages, and a pre-chat form', () => {
    setup(chatById('chat-5'));
    expect(screen.getByRole('heading', { name: 'Test 10.11' })).toBeInTheDocument();
    const thread = screen.getByRole('region', { name: 'Transcript with Test 10.11' });
    expect(
      within(thread).getByText('Welcome back, let us know if you have any questions.'),
    ).toBeInTheDocument();
    expect(within(thread).getByText('Pre-chat form')).toBeInTheDocument();
  });

  it('renders the closed notice, with default text when none is given', () => {
    const chat = chatById('chat-1');
    const closed = chat.messages.find((m) => m.type === 'system-closed');
    expect(closed).toBeDefined();
    setup(chat);
    expect(screen.getByText(/^Archived - closed by agent • /)).toBeInTheDocument();
  });

  it('shows a given closed text, and a message without a form falls back to a bubble', () => {
    const base = chatById('chat-1');
    setup({
      ...base,
      messages: [
        {
          id: 's',
          sender: 'system',
          author: 'System',
          timestamp: '1:00',
          type: 'system-closed',
          text: 'Done here',
        },
        {
          id: 'f',
          sender: 'visitor',
          author: 'Vee',
          timestamp: '1:01',
          type: 'pre-chat-form',
          text: 'plain',
        },
      ],
    });
    expect(screen.getByText('Done here')).toBeInTheDocument();
    expect(screen.getByText('plain')).toBeInTheDocument();
  });

  it('navigates to the previous and next chat with the customer', async () => {
    const a = setup(chatById('chat-5'));
    await userEvent.click(screen.getByRole('button', { name: 'Previous chat with this customer' }));
    expect(a.onNavigate).toHaveBeenCalledWith('chat-6');
    expect(screen.queryByRole('button', { name: 'Next chat with this customer' })).not.toBeInTheDocument();
  });

  it('offers next chat only when there is one', async () => {
    const a = setup(chatById('chat-6'));
    expect(
      screen.queryByRole('button', { name: 'Previous chat with this customer' }),
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Next chat with this customer' }));
    expect(a.onNavigate).toHaveBeenCalledWith('chat-5');
  });

  it('prints the transcript from the actions menu', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    setup(chatById('chat-1'));
    await userEvent.click(screen.getByRole('button', { name: 'More conversation actions' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Print Transcript' }));
    expect(print).toHaveBeenCalled();
  });

  it('removes a tag', async () => {
    const a = setup(chatById('chat-5'));
    await userEvent.click(screen.getByRole('button', { name: 'Remove tag lead' }));
    expect(a.onRemoveTag).toHaveBeenCalledWith('chat-5', 'lead');
  });

  it('adds a trimmed tag and closes the form', async () => {
    const a = setup(chatById('chat-5'));
    await userEvent.click(screen.getByRole('button', { name: 'Add tag' }));
    const input = await screen.findByRole('textbox', { name: 'New tag' });
    expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled();
    await userEvent.type(input, '  vip  ');
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(a.onAddTag).toHaveBeenCalledWith('chat-5', 'vip');
    expect(screen.queryByRole('textbox', { name: 'New tag' })).not.toBeInTheDocument();
  });

  it('does not add a tag the chat already has', async () => {
    const a = setup(chatById('chat-5'));
    await userEvent.click(screen.getByRole('button', { name: 'Add tag' }));
    await userEvent.type(await screen.findByRole('textbox', { name: 'New tag' }), 'lead{Enter}');
    expect(a.onAddTag).not.toHaveBeenCalled();
  });

  it('ignores an empty submit with Enter, and Cancel closes the form', async () => {
    const a = setup(chatById('chat-5'));
    await userEvent.click(screen.getByRole('button', { name: 'Add tag' }));
    const input = await screen.findByRole('textbox', { name: 'New tag' });
    await userEvent.type(input, '   {Enter}');
    expect(a.onAddTag).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('textbox', { name: 'New tag' })).not.toBeInTheDocument();
  });

  describe('live (platform-core) mode', () => {
    const withTranscript = (transcript: ArchivedChat['transcript']): ArchivedChat => ({
      ...chatById('chat-5'),
      transcript,
    });

    it('offers no tag footer, and the mock one does', () => {
      setup(chatById('chat-5'), true);
      expect(screen.queryByRole('button', { name: 'Add tag' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Remove tag lead' })).not.toBeInTheDocument();
    });

    it.each(['loading', 'idle'] as const)('says the transcript is loading when it is %s', (state) => {
      setup(withTranscript({ state }), true);
      expect(screen.getByText('Loading the transcript…')).toBeInTheDocument();
      expect(
        screen.queryByText('Welcome back, let us know if you have any questions.'),
      ).not.toBeInTheDocument();
    });

    it('shows the messages once the transcript is ready', () => {
      setup(withTranscript({ state: 'ready' }), true);
      expect(screen.getByText('Welcome back, let us know if you have any questions.')).toBeInTheDocument();
      expect(screen.queryByText('Loading the transcript…')).not.toBeInTheDocument();
    });

    it('shows why the transcript failed, with a Retry for that chat', async () => {
      const a = setup(withTranscript({ state: 'error', error: 'It no longer exists.' }), true);
      expect(screen.getByRole('alert')).toHaveTextContent('It no longer exists.');
      await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
      expect(a.onRetry).toHaveBeenCalledWith('chat-5');
    });

    it('shows the messages for a chat without a transcript state (mock)', () => {
      setup(chatById('chat-5'));
      expect(screen.getByText('Welcome back, let us know if you have any questions.')).toBeInTheDocument();
    });
  });
});
