import { useMemo, useState, type ComponentProps, type FormEvent, type ReactNode } from 'react';
import {
  Avatar,
  Badge,
  Button,
  DetailsSection,
  SearchField,
  Textarea,
  useToast,
} from '@brewflocktechnologies-ui/react-components';
import { X } from 'lucide-react';
import { CANNED_RESPONSES } from './details.ts';

/** The pieces the archive's and the live chat's details panels share. */

/** Who the chat is with: avatar, name and email. */
export function PersonHeader({
  name,
  email,
  presence,
}: Readonly<{ name: string; email: string; presence?: ComponentProps<typeof Avatar>['presence'] }>) {
  return (
    <div className="flex items-center gap-s pb-s">
      <Avatar name={name} presence={presence} />
      <div className="min-w-0">
        <p className="m-0 truncate font-semibold text-foreground-1">{name}</p>
        <p className="m-0 truncate text-foreground-3">{email}</p>
      </div>
    </div>
  );
}

interface Note {
  readonly id: string;
  readonly author: string;
  readonly text: string;
  readonly createdAt: string;
}

/** "Internal notes": the note form, then the notes (or `empty`). `onAdd` gets the trimmed text. */
export function InternalNotes({
  notes,
  placeholder,
  empty,
  onAdd,
}: Readonly<{ notes: readonly Note[]; placeholder: string; empty: string; onAdd: (text: string) => void }>) {
  const toast = useToast();
  const [text, setText] = useState('');

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!text.trim()) return;
    onAdd(text.trim());
    setText('');
    toast.show({ title: 'Note added successfully', tone: 'success' });
  }

  return (
    <DetailsSection title="Internal notes" action={<Badge>{notes.length}</Badge>}>
      <form onSubmit={add} className="flex flex-col gap-s pb-s">
        <Textarea
          label="Add a note"
          hideLabel
          placeholder={placeholder}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <div className="flex justify-end">
          <Button size="small" variant="primary" type="submit" disabled={!text.trim()}>
            Add note
          </Button>
        </div>
      </form>
      {notes.length === 0 ? (
        <p className="m-0 text-foreground-3">{empty}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-s p-0">
          {notes.map((note) => (
            <li key={note.id} className="rounded-medium border border-stroke-2 bg-background-2 p-s">
              <p className="m-0 text-foreground-1">{note.text}</p>
              <p className="m-0 mt-xxs text-foreground-3">
                {note.author} · {note.createdAt}
              </p>
            </li>
          ))}
        </ul>
      )}
    </DetailsSection>
  );
}

/** "Canned responses": a search box over the responses; `renderItem` draws each one that matches. */
export function CannedResponses({
  renderItem,
  noMatch,
}: Readonly<{
  renderItem: (response: (typeof CANNED_RESPONSES)[number]) => ReactNode;
  noMatch: ReactNode;
}>) {
  const [query, setQuery] = useState('');
  const responses = useMemo(
    () =>
      CANNED_RESPONSES.filter((c) =>
        `${c.title} ${c.text}`.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [query],
  );
  return (
    <DetailsSection title="Canned responses">
      <div className="flex flex-col gap-s">
        <SearchField
          label="Search canned responses"
          hideLabel
          placeholder="Search canned responses..."
          value={query}
          onValueChange={setQuery}
          onClear={() => setQuery('')}
          clearLabel="Clear search"
          clearIcon={<X size={14} aria-hidden />}
        />
        {responses.length === 0 ? (
          noMatch
        ) : (
          <ul className="m-0 flex list-none flex-col gap-xs p-0">{responses.map(renderItem)}</ul>
        )}
      </div>
    </DetailsSection>
  );
}
