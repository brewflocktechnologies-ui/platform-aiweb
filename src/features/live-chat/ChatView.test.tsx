import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderScreen } from '../../test/render.tsx';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatView, type ChatSource } from './ChatView.tsx';
import { MOCK_CONVERSATIONS } from './mock.ts';

// jsdom has no DataTransfer, which the composer uses to copy the picked files.
class FakeDataTransfer {
  private readonly list: File[] = [];
  readonly items = { add: (file: File) => void this.list.push(file) };
  get files() {
    return this.list;
  }
}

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
  beforeEach(() => vi.stubGlobal('DataTransfer', FakeDataTransfer));
  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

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

  it('passes retry, discard and canAttach to the thread', async () => {
    const retry = vi.fn();
    const discard = vi.fn();
    const failed = {
      id: 'out-1',
      sender: 'agent' as const,
      author: 'You',
      text: 'lost',
      timestamp: '10:00 am',
      delivery: 'failed' as const,
      error: 'No luck.',
    };
    const first = { ...MOCK_CONVERSATIONS[0]!, messages: [failed] };
    const { container } = renderScreen(
      '/',
      <ChatView
        chat={source({ conversations: [first], selectedId: first.id, retry, discard, canAttach: false })}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(retry).toHaveBeenCalledWith('out-1');
    await userEvent.click(screen.getByRole('button', { name: 'Discard' }));
    expect(discard).toHaveBeenCalledWith('out-1');
    await userEvent.upload(
      container.querySelector('input[type="file"]') as HTMLInputElement,
      new File(['a'], 'a.txt', { type: 'text/plain' }),
    );
    expect(await screen.findByText('Files cannot be sent in the live chat yet')).toBeInTheDocument();
  });

  describe('drafts and the narrow-screen panes', () => {
    function Harness({ resolve = vi.fn(), send = vi.fn() }: { resolve?: () => void; send?: () => void }) {
      const [id, setId] = useState('live-1');
      return (
        <ChatView
          chat={source({ conversations: MOCK_CONVERSATIONS, selectedId: id, select: setId, resolve, send })}
        />
      );
    }
    const composer = (name: string) => screen.getByRole('textbox', { name: `Message ${name}` });
    const open = (name: string) =>
      userEvent.click(within(screen.getByRole('list', { name: 'Conversations' })).getByText(name));
    const root = (container: HTMLElement) => container.firstElementChild as HTMLElement;
    const list = () => screen.getByRole('region', { name: 'Live chats' });
    const thread = (name: string) => screen.getByRole('region', { name: `Chat with ${name}` });

    it('keeps a draft per conversation', async () => {
      renderScreen('/', <Harness />);
      await userEvent.type(composer('Sarah Jenkins'), 'for Sarah');
      await open('Marcus Lee');
      expect(composer('Marcus Lee')).toHaveValue('');
      await userEvent.type(composer('Marcus Lee'), 'for Marcus');
      await open('Sarah Jenkins');
      expect(composer('Sarah Jenkins')).toHaveValue('for Sarah');
      await open('Marcus Lee');
      expect(composer('Marcus Lee')).toHaveValue('for Marcus');
    });

    it("puts a quick reply in the active conversation's draft only", async () => {
      renderScreen('/', <Harness />);
      await userEvent.click(screen.getByRole('button', { name: 'Let me check that for you.' }));
      expect(composer('Sarah Jenkins')).toHaveValue('Let me check that for you.');
      await open('Marcus Lee');
      expect(composer('Marcus Lee')).toHaveValue('');
    });

    it('clears only the draft of the conversation that sends', async () => {
      const send = vi.fn();
      renderScreen('/', <Harness send={send} />);
      await userEvent.type(composer('Sarah Jenkins'), 'one');
      await open('Marcus Lee');
      await userEvent.type(composer('Marcus Lee'), 'two{Enter}');
      expect(send).toHaveBeenCalledWith('two', []);
      expect(composer('Marcus Lee')).toHaveValue('');
      await open('Sarah Jenkins');
      expect(composer('Sarah Jenkins')).toHaveValue('one');
    });

    it('starts on the list: the list shows and the thread waits', () => {
      const { container } = renderScreen('/', <Harness />);
      expect(root(container)).toHaveAttribute('data-pane', 'list');
      expect(list()).not.toHaveClass('hidden');
      expect(list()).toHaveClass('lg:flex');
      expect(thread('Sarah Jenkins')).toHaveClass('hidden', 'lg:flex');
    });

    it('shows the thread after selecting, and the list again after Back or Resolve', async () => {
      const resolve = vi.fn();
      const { container } = renderScreen('/', <Harness resolve={resolve} />);
      await open('Marcus Lee');
      expect(root(container)).toHaveAttribute('data-pane', 'thread');
      expect(list()).toHaveClass('hidden', 'lg:flex');
      expect(thread('Marcus Lee')).not.toHaveClass('hidden');
      await userEvent.click(screen.getByRole('button', { name: 'Back to chats' }));
      expect(root(container)).toHaveAttribute('data-pane', 'list');
      expect(list()).not.toHaveClass('hidden');
      await open('Marcus Lee');
      await userEvent.click(screen.getByRole('button', { name: 'More options' }));
      await userEvent.click(await screen.findByRole('menuitem', { name: 'Resolve chat' }));
      expect(resolve).toHaveBeenCalledWith('live-2');
      expect(root(container)).toHaveAttribute('data-pane', 'list');
    });

    it('shows the list when no conversation is open', () => {
      const { container } = renderScreen(
        '/',
        <ChatView chat={source({ conversations: MOCK_CONVERSATIONS })} />,
      );
      expect(root(container)).toHaveAttribute('data-pane', 'list');
      expect(list()).not.toHaveClass('hidden');
      expect(screen.getByText('Select a conversation to start chatting.')).toHaveClass('hidden', 'lg:grid');
    });
  });

  it('passes the badge detail to the list', () => {
    render(<ChatView chat={source()} badge="Error" badgeDetail="Connection: disconnected" />);
    expect(screen.getByRole('button', { name: 'Connection details' })).toBeInTheDocument();
  });
});
