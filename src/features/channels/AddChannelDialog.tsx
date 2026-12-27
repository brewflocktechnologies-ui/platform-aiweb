import { useState } from 'react';
import {
  Button,
  FormDialog,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  useToast,
} from '@brewflocktechnologies-ui/react-components';
import { IconPlus, IconTrash } from '../../icons.tsx';
import type { Workspace } from '../../mock/store.ts';
import { addChannels, CHANNEL_TYPES, type NewChannel } from './channels.ts';

interface Props {
  tenantName: string;
  workspaces: readonly Workspace[];
  defaultWsId: string;
  onClose: () => void;
}

const typeOptions = CHANNEL_TYPES.map((t) => ({ value: t, label: t }));

/** "Add Channel — Tenant": fill the form, "+ Add Channel" queues it in the list, "Save Channel(s)" saves the list. */
export function AddChannelDialog({ tenantName, workspaces, defaultWsId, onClose }: Readonly<Props>) {
  const toast = useToast();
  const [wsId, setWsId] = useState(defaultWsId);
  const [type, setType] = useState<string>(CHANNEL_TYPES[0]);
  const [name, setName] = useState('');
  const [endpoint, setEndpoint] = useState('');
  const [queue, setQueue] = useState<NewChannel[]>([]);

  const wsOptions = workspaces.map((w) => ({ value: w.id, label: w.name }));
  const required = () => toast.show({ title: 'Instance Name and Endpoint required', tone: 'warning' });

  function queueCurrent() {
    if (!name.trim() || !endpoint.trim()) {
      required();
      return;
    }
    setQueue((q) => [...q, { wsId, type, name: name.trim(), endpoint: endpoint.trim() }]);
    setName('');
    setEndpoint('');
  }

  function save() {
    const items = [...queue];
    if (name.trim() && endpoint.trim()) {
      items.push({ wsId, type, name: name.trim(), endpoint: endpoint.trim() });
    }
    if (!items.length) {
      required();
      return false;
    }
    addChannels(items);
    toast.show({ title: `${items.length} channel${items.length > 1 ? 's' : ''} added ✓`, tone: 'success' });
    return true;
  }

  return (
    <FormDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      eyebrow="CHANNELS"
      title={`Add Channel — ${tenantName}`}
      closeLabel="Close"
      cancelLabel="Cancel"
      submitLabel={`Save Channel${queue.length > 1 ? 's' : ''}`}
      onSubmit={save}
      noValidate
    >
      <div className="flex justify-end">
        <Button size="small" variant="primary" icon={<IconPlus />} onClick={queueCurrent}>
          Add Channel
        </Button>
      </div>
      <div className="grid grid-cols-1 gap-m sm:grid-cols-2">
        <Select label="Workspace" value={wsId} onValueChange={(v) => v && setWsId(v)} options={wsOptions} />
        <Select
          label="Channel Type"
          value={type}
          onValueChange={(v) => v && setType(v)}
          options={typeOptions}
        />
        <Input
          label="Instance Name *"
          placeholder="WhatsApp Support"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Input
          label="Endpoint *"
          placeholder="+91 22 4000 1001"
          value={endpoint}
          onChange={(e) => setEndpoint(e.target.value)}
        />
      </div>
      {queue.length ? (
        <Table aria-label="Channels to save">
          <TableHeader>
            <TableRow>
              <TableHead>CHANNEL</TableHead>
              <TableHead>TYPE</TableHead>
              <TableHead>WORKSPACE</TableHead>
              <TableHead align="end">ACTION</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {queue.map((item, index) => (
              <TableRow key={`${item.name}-${index}`}>
                <TableCell>
                  <strong>{item.name}</strong>
                  <div className="text-200 text-foreground-3">{item.endpoint}</div>
                </TableCell>
                <TableCell>{item.type}</TableCell>
                <TableCell>{workspaces.find((w) => w.id === item.wsId)?.name}</TableCell>
                <TableCell align="end">
                  <Button
                    variant="ghost"
                    size="small"
                    aria-label={`Delete ${item.name}`}
                    icon={<IconTrash />}
                    onClick={() => setQueue((q) => q.filter((_, i) => i !== index))}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : null}
    </FormDialog>
  );
}
