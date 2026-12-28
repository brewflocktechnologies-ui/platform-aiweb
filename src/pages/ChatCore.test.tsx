import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CoreOffer, CoreSession } from '../features/live-chat/core/api.ts';
import type { RealtimeState } from '../features/live-chat/core/realtime.ts';
import { useCoreChat } from '../features/live-chat/core/useCoreChat.ts';
import { renderScreen } from '../test/render.tsx';
import { ChatPage } from './ChatPage.tsx';

vi.mock('../features/live-chat/core/useCoreChat.ts', () => ({ useCoreChat: vi.fn() }));

const acceptOffer = vi.fn().mockResolvedValue(undefined);
const declineOffer = vi.fn().mockResolvedValue(undefined);
const dismissNotice = vi.fn();
const goAvailable = vi.fn().mockResolvedValue(undefined);

function core(value: RealtimeState, error = '', offers: CoreOffer[] = [], notice = '', status = 'AVAILABLE') {
  vi.mocked(useCoreChat).mockReturnValue({
    conversations: [],
    selectedId: '',
    typing: {},
    select: vi.fn(),
    send: vi.fn(),
    addNote: vi.fn(),
    resolve: vi.fn(),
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
  afterEach(() => vi.unstubAllEnvs());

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
    expect(screen.getByText('Live · platform-core')).toBeInTheDocument();
    expect(screen.queryByText('Mock · not connected')).not.toBeInTheDocument();
    expect(
      screen.getByText(
        'Connected as an agent. When a visitor starts a chat you get an offer to accept here.',
      ),
    ).toBeInTheDocument();
  });

  it('says the state while it is not live', async () => {
    core('connecting');
    renderScreen('/chat', <ChatPage />);
    await connect();
    expect(screen.getByText('Core · connecting')).toBeInTheDocument();
  });

  it('puts an error in the badge', async () => {
    core('live', '500 boom');
    renderScreen('/chat', <ChatPage />);
    await connect();
    expect(screen.getByText('Live · platform-core · 500 boom')).toBeInTheDocument();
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
