import type { Channel } from '../../mock/store.ts';

/** A channel's name with its endpoint under it, as the template's first column. */
export function ChannelCell({ channel }: Readonly<{ channel: Pick<Channel, 'name' | 'endpoint'> }>) {
  return (
    <>
      <strong>{channel.name}</strong>
      <div className="text-200 text-foreground-3">{channel.endpoint}</div>
    </>
  );
}
