import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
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
