import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChatView, type ChatSource } from './ChatView.tsx';
import { MOCK_CONVERSATIONS } from './mock.ts';

function source(over: Partial<ChatSource> = {}): ChatSource {
  return {
    conversations: [],
    selectedId: '',
    typing: {},
    select: vi.fn(),
    send: vi.fn(),
    addNote: vi.fn(),
    resolve: vi.fn(),
    ...over,
  };
}

describe('ChatView', () => {
  afterEach(() => localStorage.clear());

  it('says conversations appear here when there are none', () => {
    render(<ChatView chat={source()} />);
    expect(screen.getByText(/Conversations appear here when visitors start a chat/)).toBeInTheDocument();
  });

  it('asks to select a conversation when there are some but none is open', () => {
    render(<ChatView chat={source({ conversations: MOCK_CONVERSATIONS })} />);
    expect(screen.getByText('Select a conversation to start chatting.')).toBeInTheDocument();
  });

  it('shows the empty text it is given and what is drawn over the screen', () => {
    render(
      <ChatView chat={source()} emptyText="Nothing yet">
        <p>overlay</p>
      </ChatView>,
    );
    expect(screen.getByText('Nothing yet')).toBeInTheDocument();
    expect(screen.getByText('overlay')).toBeInTheDocument();
  });

  it('has a sound switch that mutes the chime and keeps the choice', async () => {
    render(<ChatView chat={source({ conversations: MOCK_CONVERSATIONS })} />);
    await userEvent.click(screen.getByRole('button', { name: 'Mute message sound' }));
    expect(screen.getByRole('button', { name: 'Unmute message sound' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(localStorage.getItem('aiweb.chat.sound')).toBe('off');
  });
});
