import { useMemo, useState, type FormEvent } from 'react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  DetailsList,
  DetailsPanel,
  DetailsRow,
  DetailsSection,
  SearchField,
  Textarea,
  useToast,
  type DetailsPanelTab,
} from '@brewflocktechnologies-ui/react-components';
import { ChevronRight, X } from 'lucide-react';
import { detailsTabs, type DetailsTab } from '../archives/ArchivesDetails.tsx';
import { CANNED_RESPONSES } from './mock.ts';
import type { Conversation } from './types.ts';

interface TabProps {
  readonly conversation: Conversation;
}

function InfoTab({ conversation }: TabProps) {
  const { visitor } = conversation;
  return (
    <>
      <DetailsSection title="General info">
        <div className="flex items-center gap-s pb-s">
          <Avatar name={conversation.name} presence={conversation.status} />
          <div className="min-w-0">
            <p className="m-0 truncate font-semibold text-foreground-1">{conversation.name}</p>
            <p className="m-0 truncate text-foreground-3">{visitor.email}</p>
          </div>
        </div>
        <DetailsList>
          {visitor.phone ? <DetailsRow label="Phone" value={visitor.phone} /> : null}
          <DetailsRow label="Local time" value={visitor.localTime} />
          <DetailsRow label="Location" value={visitor.location} valueTitle={visitor.location} />
        </DetailsList>
        {visitor.tags.length > 0 ? (
          <div className="flex flex-wrap gap-xs pt-s">
            {visitor.tags.map((tag) => (
              <Badge key={tag} tone={tag === 'lead' ? 'warning' : 'info'}>
                {tag}
              </Badge>
            ))}
          </div>
        ) : null}
      </DetailsSection>
      <DetailsSection title="Chat info">
        <DetailsList>
          <DetailsRow label="Chat ID" value={conversation.id} />
          <DetailsRow label="Active duration" value={visitor.chattingTime} />
          <DetailsRow label="Current page" value={visitor.startedUrl} valueTitle={visitor.startedUrl} />
          <DetailsRow label="Routing queue" value="Live Support" />
        </DetailsList>
      </DetailsSection>
      <DetailsSection title="Technology">
        <DetailsList>
          <DetailsRow label="IP address" value={visitor.ipAddress} />
          <DetailsRow label="OS" value={visitor.os} />
          <DetailsRow label="Browser" value={visitor.browser} />
          <DetailsRow label="Device" value={visitor.device} />
        </DetailsList>
      </DetailsSection>
    </>
  );
}

function NotesTab({
  conversation,
  onAddNote,
  onInsert,
}: TabProps & {
  readonly onAddNote: (text: string) => void;
  readonly onInsert: (text: string) => void;
}) {
  const toast = useToast();
  const [text, setText] = useState('');
  const [canned, setCanned] = useState('');
  const responses = useMemo(
    () =>
      CANNED_RESPONSES.filter((c) =>
        `${c.title} ${c.text}`.toLowerCase().includes(canned.trim().toLowerCase()),
      ),
    [canned],
  );

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!text.trim()) return;
    onAddNote(text);
    setText('');
    toast.show({ title: 'Note added successfully', tone: 'success' });
  }

  return (
    <>
      <DetailsSection title="Internal notes" action={<Badge>{conversation.notes.length}</Badge>}>
        <form onSubmit={add} className="flex flex-col gap-s pb-s">
          <Textarea
            label="Add a note"
            hideLabel
            placeholder="Leave a private note about this chat..."
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <div className="flex justify-end">
            <Button size="small" variant="primary" type="submit" disabled={!text.trim()}>
              Add note
            </Button>
          </div>
        </form>
        {conversation.notes.length === 0 ? (
          <p className="m-0 text-foreground-3">No notes recorded yet.</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-s p-0">
            {conversation.notes.map((note) => (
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
      <DetailsSection title="Canned responses">
        <div className="flex flex-col gap-s">
          <SearchField
            label="Search canned responses"
            hideLabel
            placeholder="Search canned responses..."
            value={canned}
            onValueChange={setCanned}
            onClear={() => setCanned('')}
            clearLabel="Clear search"
            clearIcon={<X size={14} aria-hidden />}
          />
          <ul className="m-0 flex list-none flex-col gap-xs p-0">
            {responses.map((c) => (
              <li key={c.title} className="flex flex-col gap-xs rounded-medium border border-stroke-2 p-s">
                <p className="m-0 font-semibold text-foreground-1">{c.title}</p>
                <p className="m-0 text-foreground-2">{c.text}</p>
                <div className="flex justify-end">
                  <Button
                    size="small"
                    onClick={() => onInsert(c.text)}
                    aria-label={`Insert ${c.title} into composer`}
                  >
                    Insert
                  </Button>
                </div>
              </li>
            ))}
            {responses.length === 0 ? <li className="text-foreground-3">No matching responses.</li> : null}
          </ul>
        </div>
      </DetailsSection>
    </>
  );
}

function AppsTab() {
  return (
    <DetailsSection title="Connected Apps">
      <div className="flex flex-col gap-s">
        <Card title="HubSpot CRM" headingLevel={4}>
          <DetailsList>
            <DetailsRow label="Contact Stage" value="Active Lead" />
            <DetailsRow label="Assigned Agent" value="You" />
            <DetailsRow label="Pipeline Value" value="$4,500.00" />
          </DetailsList>
        </Card>
        <Card title="Jira Service Desk" headingLevel={4}>
          <DetailsList>
            <DetailsRow label="Ticket" value="#CHAT-2041" />
            <DetailsRow label="Priority" value="Medium" badge="Medium" badgeTone="warning" />
            <DetailsRow label="Status" value="In Progress" badge="In Progress" badgeTone="info" />
          </DetailsList>
        </Card>
        <Card title="Stripe Billing" headingLevel={4}>
          <DetailsList>
            <DetailsRow label="Plan" value="Pro Annual" />
            <DetailsRow label="MRR" value="$89.00" />
            <DetailsRow label="Billing Status" value="Active" badge="Active" badgeTone="success" />
          </DetailsList>
        </Card>
      </div>
    </DetailsSection>
  );
}

interface Props extends TabProps {
  readonly tab: DetailsTab;
  readonly onTabChange: (tab: DetailsTab) => void;
  readonly onHide: () => void;
  readonly onAddNote: (text: string) => void;
  readonly onInsert: (text: string) => void;
}

export function LiveChatDetails({ conversation, tab, onTabChange, onHide, onAddNote, onInsert }: Props) {
  const tabs: DetailsPanelTab[] = [
    { ...detailsTabs[0], content: <InfoTab conversation={conversation} /> },
    {
      ...detailsTabs[1],
      content: <NotesTab conversation={conversation} onAddNote={onAddNote} onInsert={onInsert} />,
    },
    { ...detailsTabs[2], content: <AppsTab /> },
  ];
  return (
    <DetailsPanel
      label="Visitor details"
      tabsLabel="Details sections"
      tabs={tabs}
      tab={tab}
      onTabChange={(value) => onTabChange(value as DetailsTab)}
      hideLabel="Hide Details Panel"
      hideIcon={<ChevronRight size={16} aria-hidden />}
      onHide={onHide}
    />
  );
}
