import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CoreConversation, CoreMessage } from '../features/live-chat/core/api.ts';
import { renderScreen } from '../test/render.tsx';
import { ArchivedChatPage } from './ArchivedChatPage.tsx';

describe('Archived chat', () => {
  it('shows the archives list, the selected transcript and the collapsed details rail (mock data)', () => {
    renderScreen('/archived-chat', <ArchivedChatPage />);
    expect(screen.getByText('1,328 chats')).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Archived chats' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(6);
    expect(screen.getByRole('region', { name: 'Transcript with Test 10.11' })).toBeInTheDocument();
    expect(screen.getByText('Welcome back, let us know if you have any questions.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open Details Panel' })).toBeInTheDocument();
  });

  it('filters by tag and by search', async () => {
    renderScreen('/archived-chat', <ArchivedChatPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Add filter' }));
    await userEvent.click(await screen.findByRole('button', { name: 'botengine-transfer' }));
    const list = screen.getByRole('list', { name: 'Archived chats' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search in archives' }), 'xyz-no-match');
    expect(screen.getByText('No archived chats match your filter.')).toBeInTheDocument();
  });

  it('moves to the previous chat with the same customer, and adds and removes a tag', async () => {
    renderScreen('/archived-chat', <ArchivedChatPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Previous chat with this customer' }));
    expect(screen.getByRole('button', { name: 'Next chat with this customer' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Add tag' }));
    await userEvent.type(await screen.findByRole('textbox', { name: 'New tag' }), 'priority');
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Remove tag priority' }));
    expect(screen.queryByRole('button', { name: 'Remove tag priority' })).not.toBeInTheDocument();
  });

  it('opens the details panel from the rail and adds a note', async () => {
    renderScreen('/archived-chat', <ArchivedChatPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Open Details Panel' }));
    expect(screen.getByText('R99GL02NU0')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Notes & Canned Responses' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'Add a note' }), 'Call back tomorrow');
    await userEvent.click(screen.getByRole('button', { name: 'Add note' }));
    expect(screen.getByText('Call back tomorrow')).toBeInTheDocument();
  });

  it('does not add the same tag twice', async () => {
    renderScreen('/archived-chat', <ArchivedChatPage />);
    const existing = screen.getAllByRole('button', { name: /^Remove tag / })[0]!;
    const tag = existing.getAttribute('aria-label')!.replace('Remove tag ', '');
    const count = screen.getAllByRole('button', { name: `Remove tag ${tag}` }).length;
    await userEvent.click(screen.getByRole('button', { name: 'Add tag' }));
    await userEvent.type(await screen.findByRole('textbox', { name: 'New tag' }), tag);
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.getAllByRole('button', { name: `Remove tag ${tag}` })).toHaveLength(count);
  });
});

describe('Archived chat, live (dev, platform-core)', () => {
  let reply: Record<string, [number, unknown][]>;
  let closed: CoreConversation[];
  let transcript: CoreMessage[];
  let paths: string[];

  const chat = (n: number): CoreConversation => ({
    id: `c-${String(n).padStart(2, '0')}`,
    lifecycle: 'CLOSED',
    customer: { displayName: `Visitor ${n}` },
    subject: `Subject ${n}`,
    createdAt: '2024-02-15T10:00:00Z',
    closedAt: '2024-02-15T10:05:00Z',
    closeReason: 'AGENT_CLOSED',
    lastMessageSeq: 1,
  });
  const respond = (status: number, body: unknown) =>
    Promise.resolve({ status, ok: status < 400, json: () => Promise.resolve(body) });

  function stub() {
    reply = {};
    closed = [];
    transcript = [
      { seq: 1, senderType: 'CUSTOMER', body: 'Where is my parcel?', createdAt: '2024-02-15T10:01:00Z' },
    ];
    paths = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        const path = String(url).replace('/chat-api/api/v1/chat', '');
        paths.push(path);
        const key = path.split('?')[0]!.replace(/\/c-\d+\//, '/c-N/');
        const queued = reply[key];
        if (queued?.length) {
          const [status, body] = queued.shift()!;
          return respond(status, body);
        }
        if (path.startsWith('/workspaces/w-1/conversations?')) {
          const before = new URLSearchParams(path.split('?')[1]).get('beforeId');
          const start = before ? closed.findIndex((c) => c.id === before) + 1 : 0;
          return respond(200, { items: closed.slice(start, start + 20) });
        }
        if (path.includes('/messages')) return respond(200, { items: transcript, hasMore: false });
        return respond(404, {});
      }),
    );
  }

  async function connect() {
    renderScreen('/archived-chat', <ArchivedChatPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Connect to platform-core (dev)' }));
    await userEvent.type(screen.getByLabelText(/Supervisor access token/), 'sup');
    await userEvent.type(screen.getByLabelText(/Tenant id/), 't-1');
    await userEvent.type(screen.getByLabelText(/Workspace id/), 'w-1');
    await userEvent.click(screen.getByRole('button', { name: 'Connect' }));
  }
  const rows = () => within(screen.getByRole('list', { name: 'Archived chats' })).getAllByRole('listitem');

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('is the mock archive by default, with the tag controls and a supervisor connect panel', async () => {
    stub();
    renderScreen('/archived-chat', <ArchivedChatPage />);
    expect(screen.getByRole('button', { name: 'Add filter' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add tag' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Connect to platform-core (dev)' }));
    expect(screen.getByLabelText(/Supervisor access token/)).toBeInTheDocument();
    expect(paths).toEqual([]);
  });

  it('offers no connect panel outside development', () => {
    stub();
    vi.stubEnv('DEV', false);
    renderScreen('/archived-chat', <ArchivedChatPage />);
    expect(screen.queryByRole('button', { name: 'Connect to platform-core (dev)' })).not.toBeInTheDocument();
    expect(screen.getByText('1,328 chats')).toBeInTheDocument();
  });

  it('lists the closed chats from core with their transcript, and no tag controls', async () => {
    stub();
    closed = [chat(1), chat(2)];
    await connect();
    expect(await screen.findByText('2 chats loaded')).toBeInTheDocument();
    expect(rows()).toHaveLength(2);
    expect(paths[0]).toBe('/workspaces/w-1/conversations?lifecycle=CLOSED&limit=20');
    expect(await screen.findByText('Where is my parcel?')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add filter' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add tag' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Refresh archive' })).toBeInTheDocument();
  });

  it('opens another chat and reads its transcript', async () => {
    stub();
    closed = [chat(1), chat(2)];
    await connect();
    await screen.findByText('2 chats loaded');
    await userEvent.click(within(rows()[1]!).getByRole('button'));
    expect(await screen.findByRole('region', { name: 'Transcript with Visitor 2' })).toBeInTheDocument();
    expect(paths.some((p) => p.startsWith('/workspaces/w-1/conversations/c-02/messages'))).toBe(true);
  });

  it('says there are more when a page is full, and loads them with Load more', async () => {
    stub();
    closed = Array.from({ length: 25 }, (_, i) => chat(i + 1));
    await connect();
    expect(await screen.findByText('20+ chats loaded')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('25 chats loaded')).toBeInTheDocument();
    expect(rows()).toHaveLength(25);
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
  });

  it('says there are no closed chats yet, and has nothing to open', async () => {
    stub();
    await connect();
    expect(await screen.findByText(/No closed chats yet/)).toBeInTheDocument();
    expect(screen.getByText('No closed chat to show.')).toBeInTheDocument();
  });

  it('shows the error with a Retry that loads again', async () => {
    stub();
    closed = [chat(1)];
    reply['/workspaces/w-1/conversations'] = [[403, {}]];
    await connect();
    expect(await screen.findByText(/needs a workspace-admin \(supervisor\) token/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('1 chat loaded')).toBeInTheDocument();
    expect(rows()).toHaveLength(1);
  });

  it('shows why a transcript failed, with a Retry', async () => {
    stub();
    closed = [chat(1)];
    reply['/workspaces/w-1/conversations/c-N/messages'] = [[404, {}]];
    await connect();
    expect(await screen.findByText('It no longer exists.')).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('button', { name: 'Retry' }).at(-1)!);
    expect(await screen.findByText('Where is my parcel?')).toBeInTheDocument();
  });

  it('asks for a new token when it expired, keeps the loaded chats, and reloads with the new one', async () => {
    stub();
    closed = [chat(1), chat(2)];
    await connect();
    await screen.findByText('2 chats loaded');
    reply['/workspaces/w-1/conversations'] = [[401, {}]];
    await userEvent.click(screen.getByRole('button', { name: 'Refresh archive' }));
    const alert = await screen.findByRole('alert', { name: 'Session expired' });
    expect(alert).toHaveTextContent('The closed chats already loaded stay as they are.');
    expect(rows()).toHaveLength(2);
    await userEvent.type(screen.getByLabelText(/New supervisor access token/), 'fresh');
    await userEvent.click(screen.getByRole('button', { name: 'Reconnect' }));
    await waitFor(() =>
      expect(screen.queryByRole('alert', { name: 'Session expired' })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('button', { name: 'Disconnect' })).toBeInTheDocument();
  });

  it('disconnects back to the mock archive', async () => {
    stub();
    closed = [chat(1)];
    await connect();
    await screen.findByText('1 chat loaded');
    await userEvent.click(screen.getByRole('button', { name: 'Disconnect' }));
    expect(screen.getByText('1,328 chats')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add filter' })).toBeInTheDocument();
  });
});
