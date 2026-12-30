import { useState } from 'react';
import {
  Card,
  DetailsList,
  DetailsPanel,
  DetailsRow,
  DetailsSection,
  type DetailsPanelTab,
} from '@brewflocktechnologies-ui/react-components';
import { AppWindow, ChevronRight, StickyNote, User } from 'lucide-react';
import { DEFAULT_NOTES, type AgentNote } from './details.ts';
import { CannedResponses, InternalNotes, PersonHeader } from './DetailsParts.tsx';
import type { ArchivedChat } from './types.ts';

export type DetailsTab = 'info' | 'notes' | 'apps';

export const detailsTabs = [
  { value: 'info', label: 'Customer Details', icon: <User size={14} aria-hidden /> },
  { value: 'notes', label: 'Notes & Canned Responses', icon: <StickyNote size={14} aria-hidden /> },
  { value: 'apps', label: 'Apps & Integrations', icon: <AppWindow size={14} aria-hidden /> },
] as const;

function InfoTab({ chat, live }: Readonly<{ chat: ArchivedChat; live?: boolean }>) {
  const { customer, chatInfo, technology, preChatForm } = chat;
  return (
    <>
      <DetailsSection title="General info">
        <PersonHeader name={customer.name} email={customer.email} />
        <DetailsList>
          <DetailsRow label="Local time" value={customer.localTime} />
          <DetailsRow label="Location" value={customer.location} valueTitle={customer.location} />
          {live ? null : (
            <DetailsRow label="All chats" value={customer.allChatsCount} badge="Customer" badgeTone="info" />
          )}
        </DetailsList>
      </DetailsSection>
      <DetailsSection title="Chat info">
        <DetailsList>
          <DetailsRow label="Chat ID" value={chatInfo.chatId} />
          <DetailsRow label="Chatting time" value={chatInfo.chattingTime} />
          <DetailsRow label="Started" value={chatInfo.startedAt} />
          <DetailsRow label="Started URL" value={chatInfo.startedUrl} valueTitle={chatInfo.startedUrl} />
          <DetailsRow label="Group" value={chatInfo.group} />
        </DetailsList>
      </DetailsSection>
      {live ? null : (
        <DetailsSection title="Pre-chat form">
          <DetailsList>
            {Object.entries(preChatForm).map(([key, value]) => (
              <DetailsRow key={key} label={key.charAt(0).toUpperCase() + key.slice(1)} value={value ?? '—'} />
            ))}
          </DetailsList>
        </DetailsSection>
      )}
      {live ? null : (
        <DetailsSection title="Technology">
          <DetailsList>
            <DetailsRow label="IP address" value={technology.ipAddress} />
            <DetailsRow label="OS" value={technology.os} />
            <DetailsRow label="Browser" value={technology.browser} />
            <DetailsRow label="Device" value={technology.device} />
          </DetailsList>
        </DetailsSection>
      )}
    </>
  );
}

function NotStored({ what }: Readonly<{ what: string }>) {
  return (
    <DetailsSection title={what}>
      <p className="m-0 text-foreground-3">
        platform-core does not store this yet, so there is nothing to show.
      </p>
    </DetailsSection>
  );
}

function NotesTab({ chat }: Readonly<{ chat: ArchivedChat }>) {
  const [notes, setNotes] = useState<Record<string, AgentNote[]>>(DEFAULT_NOTES);

  function add(text: string) {
    const note: AgentNote = { id: `note-${Date.now()}`, author: chat.agent, text, createdAt: 'Just now' };
    setNotes((prev) => ({ ...prev, [chat.id]: [note, ...(prev[chat.id] ?? [])] }));
  }

  return (
    <>
      <InternalNotes
        notes={notes[chat.id] ?? []}
        placeholder="Write a note only your team sees..."
        empty="No notes yet."
        onAdd={add}
      />
      <CannedResponses
        renderItem={(c) => (
          <li key={c.title} className="rounded-medium border border-stroke-2 p-s">
            <p className="m-0 font-semibold text-foreground-1">{c.title}</p>
            <p className="m-0 text-foreground-2">{c.text}</p>
          </li>
        )}
        noMatch={<p className="m-0 text-foreground-3">No matching responses.</p>}
      />
    </>
  );
}

function AppsTab({ chat }: Readonly<{ chat: ArchivedChat }>) {
  return (
    <DetailsSection title="Connected Apps">
      <div className="flex flex-col gap-s">
        <Card title="HubSpot CRM" headingLevel={4}>
          <DetailsList>
            <DetailsRow label="Contact Stage" value="Qualified Opportunity" />
            <DetailsRow label="Owner" value={chat.agent} />
            <DetailsRow label="Deal Value" value="$3,200.00" />
          </DetailsList>
        </Card>
        <Card title="Jira Software" headingLevel={4}>
          <DetailsList>
            <DetailsRow label="Ticket" value="#CHAT-1029" />
            <DetailsRow
              label="Summary"
              value="Widget session reconnect"
              valueTitle="Widget session reconnect"
            />
            <DetailsRow label="Status" value="Resolved" badge="Resolved" badgeTone="success" />
          </DetailsList>
        </Card>
        <Card title="Stripe Billing" headingLevel={4}>
          <DetailsList>
            <DetailsRow label="Plan" value="Business Tier (Monthly)" />
            <DetailsRow label="MRR" value="$89.00" />
            <DetailsRow
              label="Payment Status"
              value="Good Standing"
              badge="Good Standing"
              badgeTone="success"
            />
          </DetailsList>
        </Card>
      </div>
    </DetailsSection>
  );
}

interface Props {
  readonly chat: ArchivedChat;
  readonly tab: DetailsTab;
  readonly onTabChange: (tab: DetailsTab) => void;
  readonly onHide: () => void;
  /** Live (platform-core) mode: only what core stores is shown; notes, canned responses and apps are mock. */
  readonly live?: boolean;
}

export function ArchivesDetails({ chat, tab, onTabChange, onHide, live }: Props) {
  const tabs: DetailsPanelTab[] = [
    { ...detailsTabs[0], content: <InfoTab chat={chat} live={live} /> },
    { ...detailsTabs[1], content: live ? <NotStored what="Notes" /> : <NotesTab chat={chat} /> },
    { ...detailsTabs[2], content: live ? <NotStored what="Apps" /> : <AppsTab chat={chat} /> },
  ];
  return (
    <DetailsPanel
      label="Customer details"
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
