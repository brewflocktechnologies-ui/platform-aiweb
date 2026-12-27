import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { getState, resetStore } from '../mock/store.ts';
import { renderScreen } from '../test/render.tsx';
import { ArchivedChatPage } from './ArchivedChatPage.tsx';
import { ChatPage } from './ChatPage.tsx';

describe('Chat', () => {
  beforeEach(() => resetStore());

  it('lists the conversations that need a reply and shows the selected one', async () => {
    renderScreen('/chat', <ChatPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Chat' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sarah Jenkins/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Hannah Reed/ })).not.toBeInTheDocument();
    const thread = screen.getByRole('list', { name: 'Conversation with Sarah Jenkins' });
    expect(within(thread).getByText(/update my Model Y delivery pin code/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('combobox', { name: 'Status' }));
    await userEvent.click(await screen.findByRole('option', { name: /AI Handling/ }));
    expect(screen.getByRole('button', { name: /Hannah Reed/ })).toBeInTheDocument();
  });

  it('sends a reply and adds an internal note', async () => {
    renderScreen('/chat', <ChatPage />);
    await userEvent.type(screen.getByLabelText('Reply to customer'), 'Done, the pin code is updated.');
    await userEvent.click(screen.getByRole('button', { name: 'Send reply' }));
    expect(await screen.findByText('Reply sent')).toBeInTheDocument();
    const sent = getState().threads.find((t) => t.id === 'th1');
    expect(sent?.messages.at(-1)).toEqual({ from: 'agent', text: 'Done, the pin code is updated.' });
    expect(sent?.status).toBe('AI Handling');

    await userEvent.click(screen.getByRole('button', { name: 'Internal note' }));
    await userEvent.type(screen.getByLabelText('Internal note', { selector: 'textarea' }), 'Check the VIN.');
    await userEvent.click(screen.getByRole('button', { name: 'Add note' }));
    expect(
      getState()
        .threads.find((t) => t.id === 'th1')
        ?.messages.at(-1)?.from,
    ).toBe('note');
  });

  it('archives a chat, then restores it from Archived chat', async () => {
    const { unmount } = renderScreen('/chat', <ChatPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Archive chat' }));
    await userEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Archive' }),
    );
    expect(getState().threads.find((t) => t.id === 'th1')?.archived).toBe(true);
    expect(getState().activity[0]?.action).toBe('Chat archived');
    unmount();

    renderScreen('/archived-chat', <ArchivedChatPage />);
    expect(screen.getByText('Sarah Jenkins')).toBeInTheDocument();
    expect(screen.getByText('Priya Nair')).toBeInTheDocument();
    const row = screen.getByRole('row', { name: /Sarah Jenkins/ });
    await userEvent.click(within(row).getByRole('button', { name: 'Restore' }));
    expect(getState().threads.find((t) => t.id === 'th1')?.archived).toBe(false);
    expect(screen.queryByText('Sarah Jenkins')).not.toBeInTheDocument();
  });

  it('views and permanently deletes an archived chat', async () => {
    renderScreen('/archived-chat', <ArchivedChatPage />);
    const row = screen.getByRole('row', { name: /Priya Nair/ });
    await userEvent.click(within(row).getByRole('button', { name: 'View' }));
    expect(screen.getByText(/charger shows a red light/)).toBeInTheDocument();
    await userEvent.click(within(row).getByRole('button', { name: 'Delete' }));
    await userEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
    );
    expect(getState().threads.some((t) => t.id === 'th4')).toBe(false);
    expect(screen.getByText('No archived chats.')).toBeInTheDocument();
  });
});
