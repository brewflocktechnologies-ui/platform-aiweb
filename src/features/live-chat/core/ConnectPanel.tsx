import { useState, type FormEvent } from 'react';
import { Button, Input, PasswordField } from '@brewflocktechnologies-ui/react-components';
import { IconEye } from '../../../icons.tsx';
import type { CoreSession } from './api.ts';

interface Props {
  readonly onConnect: (session: CoreSession) => void;
  /** Whose token it is: an agent for the live chat (the default), a supervisor for the archive. */
  readonly who?: 'agent' | 'supervisor';
}

/**
 * Dev only: connect the chat to a local platform-core. The token is an agent's access token (from
 * `node tests/chat-setup.mjs token agent01` in platform-infra); it stays in memory and is gone on reload.
 */
export function ConnectPanel({ onConnect, who = 'agent' }: Props) {
  const supervisor = who === 'supervisor';
  const [open, setOpen] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const field = (name: string) => String(form.get(name) ?? '').trim();
    const session = { token: field('token'), tenantId: field('tenantId'), workspaceId: field('workspaceId') };
    if (session.token && session.tenantId && session.workspaceId) onConnect(session);
  }

  return (
    <div className="absolute bottom-m start-m z-20 flex flex-col items-start gap-s group-data-[pane=thread]/chat:max-lg:hidden">
      {open ? (
        <form
          aria-label="Connect to platform-core"
          onSubmit={submit}
          className="flex w-80 flex-col gap-s rounded-medium border border-stroke-1 bg-surface-card p-m shadow-8"
        >
          <p className="m-0 text-foreground-3">
            {supervisor
              ? 'Dev only: lists the closed chats of a local platform-core. Needs a workspace-admin token (an agent token is refused).'
              : 'Dev only: signs in as an agent on a local platform-core and listens on Centrifugo.'}
          </p>
          <PasswordField
            label={supervisor ? 'Supervisor access token' : 'Agent access token'}
            name="token"
            autoComplete="off"
            required
            showLabel="Show token"
            hideLabel="Hide token"
            showIcon={<IconEye />}
            hideIcon={<IconEye />}
          />
          <Input
            label="Tenant id"
            name="tenantId"
            autoComplete="off"
            required
            defaultValue={import.meta.env.VITE_CHAT_TENANT_ID}
          />
          <Input
            label="Workspace id"
            name="workspaceId"
            autoComplete="off"
            required
            defaultValue={import.meta.env.VITE_CHAT_WORKSPACE_ID}
          />
          <Button type="submit">Connect</Button>
        </form>
      ) : null}
      <Button type="button" variant="secondary" onClick={() => setOpen((o) => !o)}>
        {open ? 'Close' : 'Connect to platform-core (dev)'}
      </Button>
    </div>
  );
}
