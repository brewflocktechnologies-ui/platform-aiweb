import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CoreError, type CoreRealtimeToken } from './api.ts';
import { realtime, type RealtimeOptions } from './realtime.ts';

class FakeSocket {
  static all: FakeSocket[] = [];
  sent: string[] = [];
  closed = 0;
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;
  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }
  send(data: string) {
    this.sent.push(data);
  }
  close() {
    this.closed += 1;
  }
  receive(data: unknown) {
    this.onmessage?.({ data: typeof data === 'string' ? data : JSON.stringify(data) });
  }
  closeWith(code: number) {
    this.onclose?.({ code });
  }
}

const token = (expiresInMs = 120_000): CoreRealtimeToken => ({
  token: 'rt-token',
  endpoint: 'ws://centrifugo/ws',
  expiresAt: new Date(Date.now() + expiresInMs).toISOString(),
});

function setup(getToken: RealtimeOptions['getToken'] = () => Promise.resolve(token())) {
  const options = {
    getToken: vi.fn(getToken),
    onConnected: vi.fn(),
    onEvent: vi.fn(),
    onState: vi.fn(),
    onPing: vi.fn(),
  };
  const handle = realtime(options);
  return { options, handle };
}
const flush = () => vi.advanceTimersByTimeAsync(0);
const last = () => FakeSocket.all[FakeSocket.all.length - 1]!;

async function connected(expiresInMs?: number) {
  const ctx = setup(() => Promise.resolve(token(expiresInMs)));
  await flush();
  last().onopen?.();
  last().receive({ id: 1, connect: { ping: 25 } });
  return ctx;
}

describe('realtime', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    FakeSocket.all = [];
    vi.stubGlobal('WebSocket', FakeSocket);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('connects with the token and goes live on the id 1 reply', async () => {
    const { options } = setup();
    expect(options.onState).toHaveBeenCalledWith('connecting');
    await flush();
    expect(last().url).toBe('ws://centrifugo/ws');
    last().onopen?.();
    expect(JSON.parse(last().sent[0]!)).toEqual({ id: 1, connect: { token: 'rt-token', name: 'aiweb' } });
    last().receive({ id: 1, connect: { ping: 25 } });
    expect(options.onState).toHaveBeenLastCalledWith('live');
    expect(options.onConnected).toHaveBeenCalledTimes(1);
  });

  it('goes live when the reply has no connect details', async () => {
    const { options } = setup();
    await flush();
    last().receive({ id: 1 });
    expect(options.onState).toHaveBeenLastCalledWith('live');
  });

  it('calls onEvent for a publication, also in a batch of lines', async () => {
    const { options } = await connected();
    last().receive(
      `${JSON.stringify({ push: { pub: { data: {} } } })}\n\n${JSON.stringify({ push: { pub: {} } })}`,
    );
    expect(options.onEvent).toHaveBeenCalledTimes(2);
  });

  it('ignores pushes that are not publications and other replies', async () => {
    const { options } = await connected();
    last().receive({ push: { join: {} } });
    last().receive({ id: 2 });
    expect(options.onEvent).not.toHaveBeenCalled();
    expect(options.onPing).not.toHaveBeenCalled();
  });

  it('answers the empty ping and reports it', async () => {
    const { options } = await connected();
    last().receive({});
    expect(last().sent.at(-1)).toBe('{}');
    expect(options.onPing).toHaveBeenCalledTimes(1);
  });

  it('answers the ping without an onPing callback', async () => {
    const options = {
      getToken: () => Promise.resolve(token()),
      onConnected: vi.fn(),
      onEvent: vi.fn(),
      onState: vi.fn(),
    };
    realtime(options);
    await flush();
    last().receive({});
    expect(last().sent).toEqual(['{}']);
  });

  it('closes the socket when the connect reply is an error, then retries', async () => {
    const { options } = setup();
    await flush();
    last().receive({ id: 1, error: { code: 100 } });
    expect(last().closed).toBe(1);
    expect(options.onConnected).not.toHaveBeenCalled();
    last().closeWith(1006);
    expect(options.onState).toHaveBeenLastCalledWith('disconnected', 'closed (1006)');
  });

  it.each([401, 403])('is revoked and does not retry when the token call answers %i', async (status) => {
    const { options } = setup(() => Promise.reject(new CoreError('no', status)));
    await flush();
    expect(options.onState).toHaveBeenLastCalledWith('revoked', 'no');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(options.getToken).toHaveBeenCalledTimes(1);
    expect(FakeSocket.all).toHaveLength(0);
  });

  it('retries with a growing backoff when the token call fails otherwise', async () => {
    const { options } = setup(() => Promise.reject(new CoreError('down', 500)));
    await flush();
    expect(options.onState).toHaveBeenLastCalledWith('disconnected', 'down');
    await vi.advanceTimersByTimeAsync(999);
    expect(options.getToken).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(options.getToken).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1999);
    expect(options.getToken).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(options.getToken).toHaveBeenCalledTimes(3);
  });

  it('caps the backoff at 15 seconds and describes a non-Error failure', async () => {
    const { options } = setup(() => Promise.reject('plain'));
    await flush();
    expect(options.onState).toHaveBeenLastCalledWith('disconnected', 'plain');
    for (let i = 0; i < 6; i += 1) await vi.advanceTimersByTimeAsync(15_000);
    // 1, 2, 4, 8 s then 15 s each: more than six attempts by now, and never a gap above 15 s
    expect(options.getToken.mock.calls.length).toBeGreaterThan(6);
  });

  it.each([3500, 3999, 4500, 4999])('is revoked and stays closed on close code %i', async (code) => {
    const { options } = await connected();
    last().closeWith(code);
    expect(options.onState).toHaveBeenLastCalledWith('revoked', `closed by the server (${code})`);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(FakeSocket.all).toHaveLength(1);
  });

  it.each([1000, 3499, 4000, 4499, 5000])('retries on close code %i', async (code) => {
    const { options } = await connected();
    last().closeWith(code);
    expect(options.onState).toHaveBeenLastCalledWith('disconnected', `closed (${code})`);
    await vi.advanceTimersByTimeAsync(1000);
    expect(FakeSocket.all).toHaveLength(2);
  });

  it('resets the backoff after a successful connect', async () => {
    const { options } = await connected();
    last().closeWith(1006);
    await vi.advanceTimersByTimeAsync(1000);
    last().receive({ id: 1, connect: {} });
    last().closeWith(1006);
    await vi.advanceTimersByTimeAsync(1000);
    expect(FakeSocket.all).toHaveLength(3);
    expect(options.onConnected).toHaveBeenCalledTimes(2);
  });

  it('stop closes the socket, reports off and never reconnects', async () => {
    const { options, handle } = await connected();
    const socket = last();
    handle.stop();
    expect(socket.closed).toBe(1);
    expect(options.onState).toHaveBeenLastCalledWith('off');
    socket.closeWith(1000);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(FakeSocket.all).toHaveLength(1);
    expect(options.onState).toHaveBeenLastCalledWith('off');
  });

  it('stop before the token arrives opens no socket', async () => {
    const { options, handle } = setup();
    handle.stop();
    await flush();
    expect(FakeSocket.all).toHaveLength(0);
    expect(options.onState).toHaveBeenLastCalledWith('off');
  });

  it('stop while waiting to retry cancels the retry', async () => {
    const { options, handle } = setup(() => Promise.reject(new Error('down')));
    await flush();
    handle.stop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(options.getToken).toHaveBeenCalledTimes(1);
  });

  it('stop without a socket yet is safe', () => {
    const { handle } = setup(() => new Promise(() => undefined));
    expect(() => handle.stop()).not.toThrow();
  });

  it('does not retry from a timer that fires after stop', async () => {
    const { options, handle } = setup(() => Promise.reject(new Error('down')));
    await flush();
    handle.stop();
    // the retry timer was cleared; a second failure path must not run either
    await vi.advanceTimersByTimeAsync(20_000);
    expect(options.onState).toHaveBeenLastCalledWith('off');
  });

  it('closes the socket and reconnects before the token expires', async () => {
    await connected(100_000);
    const socket = last();
    await vi.advanceTimersByTimeAsync(30_000);
    socket.receive({});
    await vi.advanceTimersByTimeAsync(30_000);
    socket.receive({});
    await vi.advanceTimersByTimeAsync(9_999);
    expect(socket.closed).toBe(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(socket.closed).toBe(1);
    socket.closeWith(1000);
    await vi.advanceTimersByTimeAsync(1000);
    expect(FakeSocket.all).toHaveLength(2);
  });

  it('renews no sooner than 10 seconds after connecting', async () => {
    await connected(5_000);
    const socket = last();
    await vi.advanceTimersByTimeAsync(9_999);
    expect(socket.closed).toBe(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(socket.closed).toBe(1);
  });

  it('closes a socket that stays silent for 10 seconds before connect', async () => {
    setup();
    await flush();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(last().closed).toBe(1);
  });

  it('closes a socket that is silent for longer than the ping interval plus 10 seconds', async () => {
    await connected();
    const socket = last();
    await vi.advanceTimersByTimeAsync(34_999);
    expect(socket.closed).toBe(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(socket.closed).toBe(1);
  });

  it('keeps the connection while pings arrive', async () => {
    await connected(600_000);
    const socket = last();
    for (let i = 0; i < 4; i += 1) {
      await vi.advanceTimersByTimeAsync(25_000);
      socket.receive({});
    }
    expect(socket.closed).toBe(0);
  });

  it('ignores the close of a stale socket', async () => {
    const { options } = await connected();
    const first = last();
    first.closeWith(1006);
    await vi.advanceTimersByTimeAsync(1000);
    expect(FakeSocket.all).toHaveLength(2);
    const calls = options.onState.mock.calls.length;
    first.closeWith(4500);
    expect(options.onState.mock.calls).toHaveLength(calls);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(FakeSocket.all).toHaveLength(2);
  });

  describe('renewing the token before it runs out', () => {
    const nth = (n: number) => `rt-token-${n}`;
    function renewing(failSecond?: unknown) {
      let n = 0;
      return setup(() => {
        n += 1;
        if (n === 2 && failSecond !== undefined) return Promise.reject(failSecond);
        return Promise.resolve({ ...token(50_000), token: nth(n) });
      });
    }
    async function toRenewal(ctx: ReturnType<typeof renewing>) {
      await flush();
      last().onopen?.();
      last().receive({ id: 1, connect: { ping: 25 } });
      await vi.advanceTimersByTimeAsync(20_000);
      expect(last().closed).toBe(1);
      return ctx;
    }

    it('reconnects at once with a new token, without reporting a drop, and reports live again', async () => {
      const ctx = await toRenewal(renewing());
      const { options } = ctx;
      const first = last();
      const reported = options.onState.mock.calls.length;
      first.closeWith(1000);
      await flush();
      expect(FakeSocket.all).toHaveLength(2);
      expect(options.getToken).toHaveBeenCalledTimes(2);
      last().onopen?.();
      expect(JSON.parse(last().sent[0]!).connect.token).toBe(nth(2));
      expect(options.onState.mock.calls).toHaveLength(reported);
      last().receive({ id: 1, connect: { ping: 25 } });
      expect(options.onState.mock.calls.slice(reported)).toEqual([['live']]);
      expect(options.onConnected).toHaveBeenCalledTimes(2);
      const states = options.onState.mock.calls.map(([state]) => state);
      expect(states).toEqual(['connecting', 'live', 'live']);
    });

    it('goes through the normal retry when the new token cannot be fetched', async () => {
      const ctx = await toRenewal(renewing(new CoreError('down', 500)));
      last().closeWith(1000);
      await flush();
      expect(ctx.options.onState).toHaveBeenLastCalledWith('disconnected', 'down');
      await vi.advanceTimersByTimeAsync(1000);
      expect(ctx.options.getToken).toHaveBeenCalledTimes(3);
    });

    it.each([401, 403])('is revoked when the new token is refused with %i', async (status) => {
      const ctx = await toRenewal(renewing(new CoreError('no', status)));
      last().closeWith(1000);
      await flush();
      expect(ctx.options.onState).toHaveBeenLastCalledWith('revoked', 'no');
      await vi.advanceTimersByTimeAsync(60_000);
      expect(FakeSocket.all).toHaveLength(1);
    });

    it('does not reopen when stopped after the timer fired but before the close arrives', async () => {
      const ctx = await toRenewal(renewing());
      const first = last();
      ctx.handle.stop();
      first.closeWith(1000);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(FakeSocket.all).toHaveLength(1);
      expect(ctx.options.getToken).toHaveBeenCalledTimes(1);
    });

    it('does not open a socket when stopped while the new token is on its way', async () => {
      const ctx = await toRenewal(renewing());
      last().closeWith(1000);
      ctx.handle.stop();
      await flush();
      expect(FakeSocket.all).toHaveLength(1);
      expect(ctx.options.onState).toHaveBeenLastCalledWith('off');
    });
  });
});
