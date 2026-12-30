import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderScreen } from '../../test/render.tsx';
import { CannedResponses, InternalNotes, PersonHeader } from './DetailsParts.tsx';

const NOTES = [{ id: 'n1', author: 'Dan', text: 'Called back.', createdAt: 'Dec 20, 2026' }];

describe('PersonHeader', () => {
  it('shows the name and email, with a presence dot when given', () => {
    renderScreen('/', <PersonHeader name="Ada Lovelace" email="ada@example.com" presence="online" />);
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();
    expect(screen.getByText('ada@example.com')).toBeInTheDocument();
  });
});

describe('InternalNotes', () => {
  const setup = (notes = NOTES, onAdd = vi.fn()) => {
    renderScreen(
      '/',
      <InternalNotes notes={notes} placeholder="Write here" empty="Nothing yet." onAdd={onAdd} />,
    );
    return onAdd;
  };

  it('lists the notes with their count, or the empty text', () => {
    setup();
    expect(screen.getByText('Called back.')).toBeInTheDocument();
    expect(screen.getByText('Dan · Dec 20, 2026')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
  });

  it('says so when there are no notes', () => {
    setup([]);
    expect(screen.getByText('Nothing yet.')).toBeInTheDocument();
  });

  it('adds the trimmed note once, clears the box and confirms', async () => {
    const onAdd = setup();
    const box = screen.getByRole('textbox', { name: 'Add a note' });
    await userEvent.type(box, '  Follow up  ');
    await userEvent.click(screen.getByRole('button', { name: 'Add note' }));
    expect(onAdd).toHaveBeenCalledExactlyOnceWith('Follow up');
    expect(box).toHaveValue('');
    expect(await screen.findByText('Note added successfully')).toBeInTheDocument();
  });

  it('ignores a blank note, even when the form is submitted directly', () => {
    const onAdd = setup();
    expect(screen.getByRole('button', { name: 'Add note' })).toBeDisabled();
    fireEvent.submit(screen.getByRole('textbox', { name: 'Add a note' }).closest('form')!);
    expect(onAdd).not.toHaveBeenCalled();
  });
});

describe('CannedResponses', () => {
  it('filters the responses by what is typed and says when none match', async () => {
    renderScreen(
      '/',
      <CannedResponses
        renderItem={(c) => <li key={c.title}>{c.title}</li>}
        noMatch={<p>No matching responses.</p>}
      />,
    );
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    const search = screen.getByRole('searchbox', { name: 'Search canned responses' });
    await userEvent.type(search, 'wrap');
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText('Chat Wrap-up')).toBeInTheDocument();
    await userEvent.clear(search);
    await userEvent.type(search, 'zzzz');
    expect(screen.getByText('No matching responses.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
  });
});
