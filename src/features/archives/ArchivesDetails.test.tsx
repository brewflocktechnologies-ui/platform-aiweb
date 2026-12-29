import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderScreen } from '../../test/render.tsx';
import { ArchivesDetails, detailsTabs, type DetailsTab } from './ArchivesDetails.tsx';
import { MOCK_ARCHIVED_CHATS } from './mock.ts';

function Harness({
  chatId = 'chat-5',
  onHide = vi.fn(),
  live = false,
}: Readonly<{ chatId?: string; onHide?: () => void; live?: boolean }>) {
  const [tab, setTab] = useState<DetailsTab>('info');
  const chat = MOCK_ARCHIVED_CHATS.find((c) => c.id === chatId)!;
  return <ArchivesDetails chat={chat} tab={tab} onTabChange={setTab} onHide={onHide} live={live} />;
}

describe('ArchivesDetails', () => {
  it('exposes three tabs', () => {
    expect(detailsTabs.map((t) => t.value)).toEqual(['info', 'notes', 'apps']);
  });

  it('shows the customer, chat, pre-chat form and technology details', () => {
    renderScreen('/', <Harness />);
    expect(screen.getByText('General info')).toBeInTheDocument();
    expect(screen.getByText('R99GL02NU0')).toBeInTheDocument();
    expect(screen.getByText('Pre-chat form')).toBeInTheDocument();
    expect(screen.getByText('Technology')).toBeInTheDocument();
  });

  it('shows a dash for a pre-chat value that is missing', () => {
    const chat = { ...MOCK_ARCHIVED_CHATS[0]!, preChatForm: { name: 'Zed', city: undefined } };
    renderScreen(
      '/',
      <ArchivesDetails chat={chat} tab="info" onTabChange={() => undefined} onHide={() => undefined} />,
    );
    expect(screen.getByText('City')).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('adds a note for the chat, toasts, and ignores a blank note', async () => {
    renderScreen('/', <Harness chatId="chat-1" />);
    await userEvent.click(screen.getByRole('tab', { name: 'Notes & Canned Responses' }));
    expect(screen.getByText('No notes yet.')).toBeInTheDocument();
    const add = screen.getByRole('button', { name: 'Add note' });
    expect(add).toBeDisabled();
    const box = screen.getByRole('textbox', { name: 'Add a note' });
    await userEvent.type(box, '   {Enter}');
    expect(screen.getByText('No notes yet.')).toBeInTheDocument();
    await userEvent.clear(box);
    await userEvent.type(box, ' Ring them back ');
    await userEvent.click(add);
    expect(screen.getByText('Ring them back')).toBeInTheDocument();
    expect(await screen.findByText('Note added successfully')).toBeInTheDocument();
    expect(box).toHaveValue('');
  });

  it('shows the default notes of a chat that has them', async () => {
    renderScreen('/', <Harness chatId="chat-5" />);
    await userEvent.click(screen.getByRole('tab', { name: 'Notes & Canned Responses' }));
    expect(screen.getByText(/Follow-up email sent with docs/)).toBeInTheDocument();
  });

  it('filters canned responses and says when none match', async () => {
    renderScreen('/', <Harness />);
    await userEvent.click(screen.getByRole('tab', { name: 'Notes & Canned Responses' }));
    const box = screen.getByRole('searchbox', { name: 'Search canned responses' });
    await userEvent.type(box, 'greeting');
    expect(screen.getByText('Greeting & Welcome')).toBeInTheDocument();
    expect(screen.queryByText('Lead Follow-up')).not.toBeInTheDocument();
    await userEvent.type(box, 'zzzz');
    expect(screen.getByText('No matching responses.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(screen.getByText('Lead Follow-up')).toBeInTheDocument();
  });

  it('shows the connected apps (mock) with the chat agent as owner', async () => {
    renderScreen('/', <Harness />);
    await userEvent.click(screen.getByRole('tab', { name: 'Apps & Integrations' }));
    expect(screen.getByText('HubSpot CRM')).toBeInTheDocument();
    expect(screen.getByText('Jira Software')).toBeInTheDocument();
    expect(screen.getByText('Stripe Billing')).toBeInTheDocument();
    expect(screen.getByText(MOCK_ARCHIVED_CHATS.find((c) => c.id === 'chat-5')!.agent)).toBeInTheDocument();
  });

  it('hides the panel', async () => {
    const onHide = vi.fn();
    renderScreen('/', <Harness onHide={onHide} />);
    await userEvent.click(screen.getByRole('button', { name: 'Hide Details Panel' }));
    expect(onHide).toHaveBeenCalled();
  });

  describe('live (platform-core) mode', () => {
    it('shows what core stores, and leaves out the pre-chat form, technology and all-chats count', () => {
      renderScreen('/', <Harness live />);
      expect(screen.getByText('General info')).toBeInTheDocument();
      expect(screen.getByText('R99GL02NU0')).toBeInTheDocument();
      expect(screen.queryByText('Pre-chat form')).not.toBeInTheDocument();
      expect(screen.queryByText('Technology')).not.toBeInTheDocument();
      expect(screen.queryByText('All chats')).not.toBeInTheDocument();
    });

    it('says notes and apps are not stored by core yet', async () => {
      renderScreen('/', <Harness live />);
      await userEvent.click(screen.getByRole('tab', { name: 'Notes & Canned Responses' }));
      expect(screen.getByText('Notes')).toBeInTheDocument();
      expect(screen.getByText(/platform-core does not store this yet/)).toBeInTheDocument();
      expect(screen.queryByText(/Follow-up email sent with docs/)).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('tab', { name: 'Apps & Integrations' }));
      expect(screen.getByText('Apps')).toBeInTheDocument();
      expect(screen.getByText(/platform-core does not store this yet/)).toBeInTheDocument();
      expect(screen.queryByText('HubSpot CRM')).not.toBeInTheDocument();
    });

    it('still shows all of it in mock mode', () => {
      renderScreen('/', <Harness />);
      expect(screen.getByText('All chats')).toBeInTheDocument();
    });
  });
});
