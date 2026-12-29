import { useState, type FormEvent } from 'react';
import { Button, PasswordField } from '@brewflocktechnologies-ui/react-components';
import { IconEye } from '../../../icons.tsx';
import { TOKEN_EXPIRED } from './api.ts';

interface Props {
  /** Carries on with the same chats and unsent messages, under a new access token. */
  readonly onReconnect: (token: string) => void;
  /** What stays as it is, when it differs from the live chat's open chats and unsent messages. */
  readonly keeps?: string;
  /** Whose token it is (default: an agent's). */
  readonly whose?: 'agent' | 'supervisor';
}

/**
 * Dev only: the pasted access token ran out (aiweb has no sign-in yet, so it cannot be renewed here). Asks for a new
 * one and keeps the open conversations, drafts and unsent messages as they are.
 */
export function SessionExpired({
  onReconnect,
  keeps = 'Your chats and unsent messages stay as they are.',
  whose = 'agent',
}: Props) {
  const [blank, setBlank] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = String(new FormData(event.currentTarget).get('token') ?? '').trim();
    setBlank(token === '');
    if (token) onReconnect(token);
  }

  return (
    <form
      aria-label="Session expired"
      onSubmit={submit}
      className="fixed start-1/2 top-m z-30 flex w-96 max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-col gap-s rounded-medium border border-danger-border bg-surface-card p-m shadow-8 rtl:translate-x-1/2"
    >
      <div role="alert" className="flex flex-col gap-s">
        <strong>Session expired</strong>
        <p className="m-0 text-foreground-3">
          {TOKEN_EXPIRED} {keeps}
        </p>
      </div>
      <PasswordField
        label={`New ${whose} access token`}
        name="token"
        autoComplete="off"
        required
        showLabel="Show token"
        hideLabel="Hide token"
        showIcon={<IconEye />}
        hideIcon={<IconEye />}
        error={blank ? 'Paste a token.' : undefined}
      />
      <Button type="submit">Reconnect</Button>
    </form>
  );
}
