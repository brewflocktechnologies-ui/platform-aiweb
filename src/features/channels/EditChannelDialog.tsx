import { useState } from 'react';
import { Button, FormDialog, Input, Select, useToast } from '@brewflocktechnologies-ui/react-components';
import type { Channel } from '../../mock/store.ts';
import { CHANNEL_TYPES, isConnected, saveChannel, STATUS_CONNECTED, STATUS_PAUSED } from './channels.ts';

const typeOptions = CHANNEL_TYPES.map((t) => ({ value: t, label: t }));
const statusOptions = [
  { value: STATUS_CONNECTED, label: 'Connect' },
  { value: STATUS_PAUSED, label: 'Pause' },
];

/** "Edit Channel — name": name, type, endpoint and status. */
export function EditChannelDialog({ channel, onClose }: Readonly<{ channel: Channel; onClose: () => void }>) {
  const toast = useToast();
  const [name, setName] = useState(channel.name);
  const [type, setType] = useState(channel.type);
  const [endpoint, setEndpoint] = useState(channel.endpoint);
  const [status, setStatus] = useState(isConnected(channel) ? STATUS_CONNECTED : STATUS_PAUSED);

  return (
    <FormDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      eyebrow="CHANNEL INSTANCE"
      title={`Edit Channel — ${channel.name}`}
      closeLabel="Close"
      cancelLabel="Cancel"
      submitLabel="Save Changes"
      noValidate
      onSubmit={() => {
        saveChannel(channel.id, {
          name: name.trim() || channel.name,
          type,
          endpoint: endpoint.trim() || channel.endpoint,
          status,
        });
        toast.show({ title: 'Channel saved ✓', tone: 'success' });
      }}
    >
      <div className="grid grid-cols-1 gap-m sm:grid-cols-2">
        <Input label="Instance Name" value={name} onChange={(e) => setName(e.target.value)} />
        <Select
          label="Channel Type"
          value={type}
          onValueChange={(v) => v && setType(v)}
          options={typeOptions}
        />
        <Input
          label="Endpoint / Handle / Number"
          value={endpoint}
          onChange={(e) => setEndpoint(e.target.value)}
        />
        <Select
          label="Status"
          value={status}
          onValueChange={(v) => v && setStatus(v)}
          options={statusOptions}
        />
      </div>
      <div className="flex">
        <Button onClick={() => toast.show({ title: 'Webhook test passed (200 OK)', tone: 'success' })}>
          Test Webhook
        </Button>
      </div>
    </FormDialog>
  );
}
