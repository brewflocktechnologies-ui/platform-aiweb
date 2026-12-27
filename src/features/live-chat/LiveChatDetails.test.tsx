import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderScreen } from '../../test/render.tsx';
import type { DetailsTab } from '../archives/ArchivesDetails.tsx';
import { LiveChatDetails } from './LiveChatDetails.tsx';
import { MOCK_CONVERSATIONS } from './mock.ts';

const byId = (id: string) => MOCK_CONVERSATIONS.find((c) => c.id === id)!;

function Harness({
  id = 'live-1',
  onAddNote = vi.fn(),
  onInsert = vi.fn(),
  onHide = vi.fn(),
}: Readonly<{
  id?: string;
  onAddNote?: (t: string) => void;
  onInsert?: (t: string) => void;
  onHide?: () => void;
}>) {
  const [tab, setTab] = useState<DetailsTab>('info');
  return (
    <LiveChatDetails
      conversation={byId(id)}
      tab={tab}
      onTabChange={setTab}
      onHide={onHide}
      onAddNote={onAddNote}
      onInsert={onInsert}
    />
  );
}

describe('LiveChatDetails', () => {
  it('shows the visitor with phone and lead tag', () => {
    renderScreen('/', <Harness />);
    expect(screen.getByText('sarah.jenkins@example.com')).toBeInTheDocument();
    expect(screen.getByText('+1 415 555 0134')).toBeInTheDocument();
    expect(screen.getByText('lead')).toBeInTheDocument();
    expect(screen.getByText('live-1')).toBeInTheDocument();
    expect(screen.getByText('macOS 14.2')).toBeInTheDocument();
  });

  it('omits the phone and tags when the visitor has none', () => {
    renderScreen('/', <Harness id="live-5" />);
    expect(screen.getByText('elena.petrova@example.com')).toBeInTheDocument();
    expect(screen.queryByText('Phone')).not.toBeInTheDocument();
    expect(screen.queryByText('lead')).not.toBeInTheDocument();
  });

  it('shows a non-lead tag too', () => {
    renderScreen('/', <Harness id="live-4" />);
    expect(screen.getByText('enterprise')).toBeInTheDocument();
  });

  it('lists notes, adds a note through the callback and toasts', async () => {
    const onAddNote = vi.fn();
    renderScreen('/', <Harness onAddNote={onAddNote} />);
    await userEvent.click(screen.getByRole('tab', { name: 'Notes & Canned Responses' }));
    expect(screen.getByText('Repeat customer, second delivery this year.')).toBeInTheDocument();
    const box = screen.getByRole('textbox', { name: 'Add a note' });
    expect(screen.getByRole('button', { name: 'Add note' })).toBeDisabled();
    await userEvent.type(box, '   {Enter}');
    expect(onAddNote).not.toHaveBeenCalled();
    await userEvent.clear(box);
    await userEvent.type(box, 'Hello');
    await userEvent.click(screen.getByRole('button', { name: 'Add note' }));
    expect(onAddNote).toHaveBeenCalledWith('Hello');
    expect(box).toHaveValue('');
    expect(await screen.findByText('Note added successfully')).toBeInTheDocument();
  });

  it('says when there are no notes', async () => {
    renderScreen('/', <Harness id="live-4" />);
    await userEvent.click(screen.getByRole('tab', { name: 'Notes & Canned Responses' }));
    expect(screen.getByText('No notes recorded yet.')).toBeInTheDocument();
  });

  it('filters canned responses, inserts one, and shows an empty result', async () => {
    const onInsert = vi.fn();
    renderScreen('/', <Harness onInsert={onInsert} />);
    await userEvent.click(screen.getByRole('tab', { name: 'Notes & Canned Responses' }));
    const search = screen.getByRole('searchbox', { name: 'Search canned responses' });
    await userEvent.type(search, 'greeting');
    expect(screen.queryByText('Lead Follow-up')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Insert Greeting & Welcome into composer' }));
    expect(onInsert).toHaveBeenCalledWith('Hello! Thanks for reaching out. How can I assist you today?');
    await userEvent.type(search, 'zzz');
    expect(screen.getByText('No matching responses.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(screen.getByText('Lead Follow-up')).toBeInTheDocument();
  });

  it('shows the mock connected apps', async () => {
    renderScreen('/', <Harness />);
    await userEvent.click(screen.getByRole('tab', { name: 'Apps & Integrations' }));
    expect(screen.getByText('Jira Service Desk')).toBeInTheDocument();
    expect(screen.getByText('Pro Annual')).toBeInTheDocument();
  });

  it('hides the panel', async () => {
    const onHide = vi.fn();
    renderScreen('/', <Harness onHide={onHide} />);
    await userEvent.click(screen.getByRole('button', { name: 'Hide Details Panel' }));
    expect(onHide).toHaveBeenCalled();
  });
});
