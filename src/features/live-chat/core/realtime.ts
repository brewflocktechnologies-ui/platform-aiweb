import type { CoreRealtimeToken } from './api.ts';

export type RealtimeState = 'connecting' | 'live' | 'disconnected' | 'revoked' | 'off';

export interface RealtimeOptions {
  getToken: () => Promise<CoreRealtimeToken>;
  /** Called on every (re)connect: delivery is best effort, so refetch over REST. */
  onConnected: () => void;
  onEvent: () => void;
  onState: (state: RealtimeState, why?: string) => void;
  /** Called on every server ping: keeps the agent's lease alive while a hidden tab slows its timers. */
  onPing?: () => void;
}

/**
 * Centrifugo's JSON protocol over a WebSocket, no client library (the same as platform-infra's chat simulator):
 * connect with a token core signed (the channels are in it), receive pushes, answer the empty ping.
 */
export function realtime({ getToken, onConnected, onEvent, onState, onPing }: RealtimeOptions) {
  let socket: WebSocket | undefined;
  let next: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  let failures = 0;

  function retry(why: string) {
    if (stopped) return;
    onState('disconnected', why);
    next = setTimeout(() => void open(), Math.min(1000 * 2 ** failures++, 15000));
  }

  /** `silent`: a planned renewal, which is not news: the state stays as it was unless the new connection cannot be made. */
  async function open(silent = false) {
    clearTimeout(next);
    if (stopped) return;
    if (!silent) onState('connecting');
    let auth: CoreRealtimeToken;
    try {
      auth = await getToken();
    } catch (error) {
      const status = (error as { status?: number }).status;
      const message = error instanceof Error ? error.message : String(error);
      // A refusal stays a refusal; anything else is tried again
      if (status !== 401 && status !== 403) return retry(message);
      stopped = true;
      return onState('revoked', message);
    }
    if (stopped) return;
    const ws = (socket = new WebSocket(auth.endpoint));
    let ping = 25;
    let renewing = false;
    let silence: ReturnType<typeof setTimeout> | undefined;
    let renew: ReturnType<typeof setTimeout> | undefined;
    const alive = (seconds: number) => {
      clearTimeout(silence);
      silence = setTimeout(() => ws.close(), seconds * 1000);
    };
    alive(10);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, connect: { token: auth.token, name: 'aiweb' } }));
    ws.onmessage = ({ data }) => {
      alive(ping + 10);
      for (const line of String(data).split('\n').filter(Boolean)) {
        const message = JSON.parse(line) as {
          id?: number;
          error?: unknown;
          connect?: { ping?: number };
          push?: { pub?: unknown };
        };
        if (message.id === 1) {
          if (message.error) return ws.close();
          ping = message.connect?.ping || ping;
          failures = 0;
          // Start again with a new token before this one runs out
          renew = setTimeout(
            () => {
              renewing = true;
              ws.close();
            },
            Math.max(Date.parse(auth.expiresAt) - Date.now() - 30000, 10000),
          );
          onState('live');
          onConnected();
        } else if (message.push?.pub) {
          onEvent();
        } else if (Object.keys(message).length === 0) {
          ws.send('{}');
          onPing?.();
        }
      }
    };
    ws.onclose = ({ code }) => {
      clearTimeout(silence);
      clearTimeout(renew);
      if (ws !== socket) return;
      // We closed it to renew the token: connect again at once, without showing a drop
      if (renewing && !stopped) return void open(true);
      // Centrifugo's "do not come back": the session or the access was revoked
      if ((code >= 3500 && code < 4000) || (code >= 4500 && code < 5000)) {
        stopped = true;
        return onState('revoked', `closed by the server (${code})`);
      }
      retry(`closed (${code})`);
    };
  }

  void open();
  return {
    stop() {
      stopped = true;
      clearTimeout(next);
      socket?.close();
      onState('off');
    },
  };
}
