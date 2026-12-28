import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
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
});
