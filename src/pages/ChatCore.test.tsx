import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TOKEN_EXPIRED, type CoreOffer, type CoreSession } from '../features/live-chat/core/api.ts';
import type { RealtimeState } from '../features/live-chat/core/realtime.ts';
import { useCoreChat } from '../features/live-chat/core/useCoreChat.ts';
import { MOCK_CONVERSATIONS } from '../features/live-chat/mock.ts';
import { renderScreen } from '../test/render.tsx';
import { ChatPage } from './ChatPage.tsx';

vi.mock('../features/live-chat/core/useCoreChat.ts', () => ({ useCoreChat: vi.fn() }));

const acceptOffer = vi.fn().mockResolvedValue(undefined);
const declineOffer = vi.fn().mockResolvedValue(undefined);
const dismissNotice = vi.fn();
const goAvailable = vi.fn().mockResolvedValue(undefined);

// jsdom has no DataTransfer, which the composer uses to copy the picked files.
class FakeDataTransfer {
  private readonly list: File[] = [];
  readonly items = { add: (file: File) => void this.list.push(file) };
  get files() {
    return this.list;
  }
}

function core(value: RealtimeState, error = '', offers: CoreOffer[] = [], notice = '', status = 'AVAILABLE') {
  vi.mocked(useCoreChat).mockReturnValue({
    conversations: [],
    selectedId: '',
    typing: {},
    select: vi.fn(),
    send: vi.fn(),
    addNote: vi.fn(),
    resolve: vi.fn(),
    retry: vi.fn(),
    discard: vi.fn(),
    canAttach: false,
    expired: false,
    state: { value },
    error,
    offers,
    acceptOffer,
    declineOffer,
    notice,
    dismissNotice,
    status,
    goAvailable,
  });
}

async function connect() {
  await userEvent.click(screen.getByRole('button', { name: 'Connect to platform-core (dev)' }));
  await userEvent.type(screen.getByLabelText(/Agent access token/), ' tok ');
  await userEvent.type(screen.getByLabelText(/Tenant id/), 't-1');
  await userEvent.type(screen.getByLabelText(/Workspace id/), 'w-1');
  await userEvent.click(screen.getByRole('button', { name: 'Connect' }));
}

describe('Chat (connected to platform-core, dev only)', () => {
  beforeEach(() => core('live'));
  beforeEach(() => vi.stubGlobal('DataTransfer', FakeDataTransfer));
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('offers the connect panel on the mock chat', () => {
    renderScreen('/chat', <ChatPage />);
    expect(screen.getByText('Mock · not connected')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Connect to platform-core (dev)' })).toBeInTheDocument();
  });

  it('switches to the core chat with the session, and says it is live', async () => {
    renderScreen('/chat', <ChatPage />);
    await connect();
    const session: CoreSession = { token: 'tok', tenantId: 't-1', workspaceId: 'w-1' };
    expect(useCoreChat).toHaveBeenCalledWith(session);
    expect(screen.getByText('Live')).toBeInTheDocument();
    expect(screen.queryByText('Mock · not connected')).not.toBeInTheDocument();
    expect(
      screen.getByText(
        'Connected as an agent. When a visitor starts a chat you get an offer to accept here.',
      ),
    ).toBeInTheDocument();
  });

  it('shows the offer popup in the connected chat and accepts from it', async () => {
    const offer: CoreOffer = {
      id: 'o-1',
      conversationId: 'c-1',
      customerDisplayName: 'Ada',
      offerExpiresAt: new Date(Date.now() + 60_000).toISOString(),
    };
    core('live', '', [offer], 'Heads up');
    renderScreen('/chat', <ChatPage />);
    await connect();
    expect(screen.getByRole('region', { name: 'Chat offer from Ada' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Heads up');
    await userEvent.click(screen.getByRole('button', { name: 'Accept chat from Ada' }));
    expect(acceptOffer).toHaveBeenCalledWith(offer);
    await userEvent.click(screen.getByRole('button', { name: 'Decline chat from Ada' }));
    expect(declineOffer).toHaveBeenCalledWith(offer);
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(dismissNotice).toHaveBeenCalled();
  });

  it('shows the away banner and sets the agent available from it', async () => {
    core('live', '', [], '', 'AWAY');
    renderScreen('/chat', <ChatPage />);
    await connect();
    expect(screen.getByText('You are set to away, so you get no new chat offers.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Set available' }));
    expect(goAvailable).toHaveBeenCalledTimes(1);
  });

  it('passes the failed-send handlers and no attachments to the live chat', async () => {
    core('live');
    const base = vi.mocked(useCoreChat)({} as CoreSession);
    const first = {
      ...MOCK_CONVERSATIONS[0]!,
      messages: [
        {
          id: 'out-1',
          sender: 'agent' as const,
          author: 'You',
          text: 'lost',
          timestamp: '10:00 am',
          delivery: 'failed' as const,
          error: 'No luck.',
        },
      ],
    };
    vi.mocked(useCoreChat).mockReturnValue({ ...base, conversations: [first], selectedId: first.id });
    const { container } = renderScreen('/chat', <ChatPage />);
    await connect();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(base.retry).toHaveBeenCalledWith('out-1');
    await userEvent.click(screen.getByRole('button', { name: 'Discard' }));
    expect(base.discard).toHaveBeenCalledWith('out-1');
    await userEvent.upload(
      container.querySelector('input[type="file"]') as HTMLInputElement,
      new File(['a'], 'a.txt', { type: 'text/plain' }),
    );
    expect(await screen.findByText('Files cannot be sent in the live chat yet')).toBeInTheDocument();
  });

  it.each([
    ['connecting', '', 'Connecting', 'warning', 'Connection: connecting'],
    ['live', '', 'Live', 'success', 'Connected to platform-core'],
    ['off', '', 'Connecting', 'warning', 'Connection: off'],
    ['disconnected', 'closed (1006)', 'Error', 'danger', 'Connection: disconnected. Reason: closed (1006)'],
    [
      'revoked',
      'closed by the server (4500)',
      'Error',
      'danger',
      'Connection: revoked. Reason: closed by the server (4500)',
    ],
  ] as const)(
    'says %s as %s, with the detail behind the info icon',
    async (value, why, text, tone, detail) => {
      core(value);
      const base = vi.mocked(useCoreChat)({} as CoreSession);
      vi.mocked(useCoreChat).mockReturnValue({ ...base, state: why ? { value, why } : { value } });
      renderScreen('/chat', <ChatPage />);
      await connect();
      const badge = screen.getByText(text).closest('[data-slot="badge"]')!;
      expect(badge).toHaveAttribute('data-tone', tone);
      const info = within(badge as HTMLElement).getByRole('button', { name: 'Connection details' });
      await userEvent.hover(info);
      expect(await screen.findByRole('tooltip')).toHaveTextContent(detail);
    },
  );

  it('says Error, with the error in the detail, when there is an error while live', async () => {
    core('live', '500 boom');
    renderScreen('/chat', <ChatPage />);
    await connect();
    const badge = screen.getByText('Error').closest('[data-slot="badge"]')!;
    expect(badge).toHaveAttribute('data-tone', 'danger');
    expect(screen.queryByText('Live')).not.toBeInTheDocument();
    await userEvent.hover(within(badge as HTMLElement).getByRole('button', { name: 'Connection details' }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Connected to platform-core. Error: 500 boom',
    );
  });

  it('gives the mock chat no info icon', () => {
    renderScreen('/chat', <ChatPage />);
    expect(screen.queryByRole('button', { name: 'Connection details' })).not.toBeInTheDocument();
  });

  it('shows no session banner while the token works', async () => {
    renderScreen('/chat', <ChatPage />);
    await connect();
    expect(screen.queryByRole('alert', { name: 'Session expired' })).not.toBeInTheDocument();
  });

  it('asks for a new token when the session expired, shows Error, and reconnects with it', async () => {
    core('live');
    const base = vi.mocked(useCoreChat)({} as CoreSession);
    vi.mocked(useCoreChat).mockReturnValue({ ...base, expired: true, error: TOKEN_EXPIRED });
    renderScreen('/chat', <ChatPage />);
    await connect();
    expect(screen.getByRole('alert', { name: 'Session expired' })).toBeInTheDocument();
    expect(screen.getByText('Error').closest('[data-slot="badge"]')).toHaveAttribute('data-tone', 'danger');
    await userEvent.type(screen.getByLabelText(/New agent access token/), ' fresh ');
    await userEvent.click(screen.getByRole('button', { name: 'Reconnect' }));
    expect(useCoreChat).toHaveBeenLastCalledWith({ token: 'fresh', tenantId: 't-1', workspaceId: 'w-1' });
  });

  it('disconnects back to the mock chat', async () => {
    renderScreen('/chat', <ChatPage />);
    await connect();
    await act(() => userEvent.click(screen.getByRole('button', { name: 'Disconnect' })));
    expect(screen.getByText('Mock · not connected')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Connect to platform-core (dev)' })).toBeInTheDocument();
  });

  it('offers no connect panel outside development', () => {
    vi.stubEnv('DEV', false);
    renderScreen('/chat', <ChatPage />);
    expect(screen.getByText('Mock · not connected')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Connect to platform-core (dev)' })).not.toBeInTheDocument();
  });
});
