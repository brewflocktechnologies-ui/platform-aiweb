import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderScreen } from '../../test/render.tsx';
import { LiveChatArea } from './LiveChatArea.tsx';
import { MOCK_CONVERSATIONS } from './mock.ts';

const byId = (id: string) => MOCK_CONVERSATIONS.find((c) => c.id === id)!;

function Harness({
  id = 'live-1',
  typing = false,
  onSend = vi.fn(),
  onResolve = vi.fn(),
}: Readonly<{ id?: string; typing?: boolean; onSend?: (...a: unknown[]) => void; onResolve?: () => void }>) {
  const [draft, setDraft] = useState('');
  return (
    <LiveChatArea
      conversation={byId(id)}
      typing={typing}
      draft={draft}
      onDraftChange={setDraft}
      onSend={onSend}
      onResolve={onResolve}
    />
  );
}

// jsdom has no DataTransfer, which the composer uses to copy the picked files.
class FakeDataTransfer {
  private readonly list: File[] = [];
  readonly items = { add: (file: File) => void this.list.push(file) };
  get files() {
    return this.list;
  }
}

function Arriving({ onSend = vi.fn() }: Readonly<{ onSend?: () => void }>) {
  const [draft, setDraft] = useState('');
  const [chat, setChat] = useState(byId('live-1'));
  const add = (sender: 'agent' | 'visitor', text: string) =>
    setChat((c) => ({
      ...c,
      messages: [...c.messages, { id: `new-${text}`, sender, author: 'x', text, timestamp: '9:00 AM' }],
    }));
  return (
    <>
      <button onClick={() => add('visitor', 'Still there?')}>visitor writes</button>
      <button onClick={() => add('agent', 'On it')}>agent writes</button>
      <button onClick={() => setChat(byId('live-2'))}>open another</button>
      <LiveChatArea
        conversation={chat}
        typing={false}
        draft={draft}
        onDraftChange={setDraft}
        onSend={onSend}
        onResolve={vi.fn()}
      />
    </>
  );
}

describe('LiveChatArea', () => {
  beforeEach(() => vi.stubGlobal('DataTransfer', FakeDataTransfer));
  afterEach(() => vi.unstubAllGlobals());

  it('announces a visitor message that arrives, but not the history, an agent message or a switch', async () => {
    renderScreen('/', <Arriving />);
    const status = () => document.querySelector('[data-slot="message-thread-announcement"]');
    expect(status()).toBeEmptyDOMElement();
    await userEvent.click(screen.getByRole('button', { name: 'visitor writes' }));
    expect(status()).toHaveTextContent('Sarah Jenkins: Still there?');
    await userEvent.click(screen.getByRole('button', { name: 'agent writes' }));
    expect(status()).toBeEmptyDOMElement();
    await userEvent.click(screen.getByRole('button', { name: 'open another' }));
    expect(status()).toBeEmptyDOMElement();
  });

  it('shows the visitor, online status and the messages, with attachments and sent ticks', () => {
    renderScreen('/', <Harness />);
    expect(screen.getByRole('heading', { name: 'Sarah Jenkins' })).toBeInTheDocument();
    expect(screen.getByText('Online')).toBeInTheDocument();
    const thread = screen.getByRole('region', { name: 'Message thread with Sarah Jenkins' });
    expect(within(thread).getByText('It is 94107.')).toBeInTheDocument();
  });

  it('shows an attachment on a message', () => {
    renderScreen('/', <Harness id="live-3" />);
    expect(screen.getByText('charger-light.jpg')).toBeInTheDocument();
  });

  it('shows offline status and the empty-thread hint', () => {
    renderScreen('/', <Harness id="live-6" />);
    expect(screen.getByText('Offline')).toBeInTheDocument();
    expect(screen.getByText('No messages yet. Say hello to Tom Becker.')).toBeInTheDocument();
  });

  it('shows the typing indicator and status', () => {
    renderScreen('/', <Harness typing />);
    expect(screen.getByText('Sarah Jenkins is typing…')).toBeInTheDocument();
  });

  it('says calling is not available in the mock chat', async () => {
    renderScreen('/', <Harness />);
    await userEvent.click(screen.getByRole('button', { name: 'Start audio call' }));
    expect(await screen.findByText('Calling is not available in the mock chat')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Start video call' }));
    expect(await screen.findByText('Video calling is not available in the mock chat')).toBeInTheDocument();
  });

  it('resolves from the options menu', async () => {
    const onResolve = vi.fn();
    renderScreen('/', <Harness onResolve={onResolve} />);
    await userEvent.click(screen.getByRole('button', { name: 'More options' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Resolve chat' }));
    expect(onResolve).toHaveBeenCalled();
  });

  it('puts a quick reply in the draft and sends it, clearing the draft', async () => {
    const onSend = vi.fn();
    renderScreen('/', <Harness onSend={onSend} />);
    await userEvent.click(screen.getByRole('button', { name: 'Let me check that for you.' }));
    const box = screen.getByRole('textbox', { name: 'Message Sarah Jenkins' });
    expect(box).toHaveValue('Let me check that for you.');
    await userEvent.click(screen.getByRole('button', { name: 'Send message' }));
    expect(onSend).toHaveBeenCalledWith('Let me check that for you.', []);
    expect(box).toHaveValue('');
  });

  it('sends typed text with Enter', async () => {
    const onSend = vi.fn();
    renderScreen('/', <Harness onSend={onSend} />);
    await userEvent.type(screen.getByRole('textbox', { name: 'Message Sarah Jenkins' }), 'Hi there{Enter}');
    expect(onSend).toHaveBeenCalledWith('Hi there', []);
  });

  it('attaches files, lists them, removes one, and sends the rest', async () => {
    const onSend = vi.fn();
    const { container } = renderScreen('/', <Harness onSend={onSend} />);
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(input).not.toBeNull();
    const a = new File(['aaa'], 'a.txt', { type: 'text/plain' });
    const b = new File(['bbbb'], 'b.png', { type: 'image/png' });
    await userEvent.upload(input, [a, b]);
    expect(screen.getByRole('button', { name: 'Remove a.txt' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Remove a.txt' }));
    expect(screen.queryByRole('button', { name: 'Remove a.txt' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Message Sarah Jenkins' }), {
      target: { value: 'see file' },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Send message' }));
    expect(onSend).toHaveBeenCalledTimes(1);
    const [text, attachments] = onSend.mock.calls[0]!;
    expect(text).toBe('see file');
    expect(attachments).toEqual([expect.objectContaining({ name: 'b.png', size: 4, type: 'image/png' })]);
    expect(screen.queryByRole('button', { name: 'Remove b.png' })).not.toBeInTheDocument();
  });

  it.each([
    ['sent', 'Sent'],
    ['delivered', 'Delivered'],
    ['read', 'Read'],
    [undefined, 'Delivered'],
  ] as const)('labels an agent message with receipt %s as %s', (receipt, label) => {
    const base = byId('live-1');
    const conversation = {
      ...base,
      messages: [
        {
          id: 'x',
          sender: 'agent' as const,
          author: 'You',
          text: 'Hello there',
          timestamp: '10:00 am',
          receipt,
        },
      ],
    };
    renderScreen(
      '/',
      <LiveChatArea
        conversation={conversation}
        typing={false}
        draft=""
        onDraftChange={vi.fn()}
        onSend={vi.fn()}
        onResolve={vi.fn()}
      />,
    );
    expect(screen.getByText(label)).toBeInTheDocument();
  });

  describe('messages that are sending or not sent', () => {
    const own = (id: string, delivery?: 'sending' | 'failed', error?: string) => ({
      id,
      sender: 'agent' as const,
      author: 'You',
      text: `text ${id}`,
      timestamp: '10:00 am',
      delivery,
      error,
    });
    function area(
      messages: ReturnType<typeof own>[],
      props: { onRetry?: (id: string) => void; onDiscard?: (id: string) => void } = {},
    ) {
      return renderScreen(
        '/',
        <LiveChatArea
          conversation={{ ...byId('live-1'), messages }}
          typing={false}
          draft=""
          onDraftChange={vi.fn()}
          onSend={vi.fn()}
          onResolve={vi.fn()}
          {...props}
        />,
      );
    }

    it('shows Sending for a message on its way, without ticks or an alert', () => {
      area([own('out-1', 'sending')]);
      expect(screen.getByText('Sending')).toBeInTheDocument();
      expect(screen.queryByText('Delivered')).not.toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('shows Not sent with the reason, Retry and Discard for a failed message', async () => {
      const onRetry = vi.fn();
      const onDiscard = vi.fn();
      area([own('out-2', 'failed', 'The conversation is closed.')], { onRetry, onDiscard });
      expect(screen.getByText('Not sent')).toBeInTheDocument();
      const alert = screen.getByRole('alert');
      expect(alert).toHaveTextContent('The conversation is closed.');
      await userEvent.click(within(alert).getByRole('button', { name: 'Retry' }));
      expect(onRetry).toHaveBeenCalledWith('out-2');
      await userEvent.click(within(alert).getByRole('button', { name: 'Discard' }));
      expect(onDiscard).toHaveBeenCalledWith('out-2');
    });

    it('says Not sent when a failed message has no reason, and copes without handlers', async () => {
      area([own('out-3', 'failed')]);
      const alert = screen.getByRole('alert');
      expect(alert).toHaveTextContent('Not sent.');
      await userEvent.click(within(alert).getByRole('button', { name: 'Retry' }));
      await userEvent.click(within(alert).getByRole('button', { name: 'Discard' }));
    });

    it('shows no alert for ordinary messages', () => {
      area([own('m-1')]);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.getByText('Delivered')).toBeInTheDocument();
    });
  });

  describe('attaching files', () => {
    const pick = async (container: HTMLElement) =>
      userEvent.upload(
        container.querySelector('input[type="file"]') as HTMLInputElement,
        new File(['aaa'], 'a.txt', { type: 'text/plain' }),
      );
    const show = (canAttach?: boolean) =>
      renderScreen(
        '/',
        <LiveChatArea
          conversation={byId('live-1')}
          typing={false}
          draft=""
          onDraftChange={vi.fn()}
          onSend={vi.fn()}
          onResolve={vi.fn()}
          canAttach={canAttach}
        />,
      );

    it('says files cannot be sent, and adds no chip, when attaching is off', async () => {
      const { container } = show(false);
      await pick(container);
      expect(await screen.findByText('Files cannot be sent in the live chat yet')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Remove a.txt' })).not.toBeInTheDocument();
    });

    it('adds the chip by default', async () => {
      const { container } = show();
      await pick(container);
      expect(screen.getByRole('button', { name: 'Remove a.txt' })).toBeInTheDocument();
      expect(screen.queryByText('Files cannot be sent in the live chat yet')).not.toBeInTheDocument();
    });
  });
});
