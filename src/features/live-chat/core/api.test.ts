import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHAT_API, CoreError, coreClient, coreErrorText, offerIsGone } from './api.ts';

const session = { token: 'tok', tenantId: 'tenant-1', workspaceId: 'ws-1' };

function answer(status: number, body?: unknown, json = true) {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: () => (json ? Promise.resolve(body) : Promise.reject(new SyntaxError('not json'))),
  };
}

function stubFetch(response: ReturnType<typeof answer>) {
  const fetchMock = vi.fn().mockResolvedValue(response);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('coreClient', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('returns the JSON of a successful answer', async () => {
    stubFetch(answer(200, { items: [1] }));
    await expect(coreClient(session)('GET', '/agents/me/offers')).resolves.toEqual({ items: [1] });
  });

  it('returns null for 204', async () => {
    stubFetch(answer(204));
    await expect(coreClient(session)('POST', '/x')).resolves.toBeNull();
  });

  it('sends the bearer token and tenant, and no content type without a body', async () => {
    const fetchMock = stubFetch(answer(200, {}));
    await coreClient(session)('GET', '/agents/me/offers');
    expect(fetchMock).toHaveBeenCalledWith(`${CHAT_API}/agents/me/offers`, {
      method: 'GET',
      headers: { authorization: 'Bearer tok', 'x-tenant-id': 'tenant-1' },
      body: undefined,
    });
  });

  it('sends a JSON body with a content type', async () => {
    const fetchMock = stubFetch(answer(200, {}));
    await coreClient(session)('PUT', '/agents/me/status', { status: 'AVAILABLE' });
    expect(fetchMock).toHaveBeenCalledWith(`${CHAT_API}/agents/me/status`, {
      method: 'PUT',
      headers: {
        authorization: 'Bearer tok',
        'x-tenant-id': 'tenant-1',
        'content-type': 'application/json',
      },
      body: '{"status":"AVAILABLE"}',
    });
  });

  it('throws a CoreError with the status, code and detail', async () => {
    stubFetch(answer(409, { code: 'CONFLICT', detail: 'Already taken', title: 'ignored' }));
    const error = await coreClient(session)('POST', '/x').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(CoreError);
    expect(error).toMatchObject({ message: '409 CONFLICT Already taken', status: 409, code: 'CONFLICT' });
  });

  it('falls back to the title when there is no detail', async () => {
    stubFetch(answer(403, { title: 'Forbidden' }));
    await expect(coreClient(session)('GET', '/x')).rejects.toMatchObject({
      message: '403 Forbidden',
      status: 403,
      code: undefined,
    });
  });

  it('reports only the status when the error body is not JSON', async () => {
    stubFetch(answer(502, undefined, false));
    await expect(coreClient(session)('GET', '/x')).rejects.toMatchObject({ message: '502', status: 502 });
  });

  it('turns a network failure into a CoreError with status 0', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('failed')));
    await expect(coreClient(session)('GET', '/x')).rejects.toMatchObject({
      message: 'No answer from platform-core: is the stack running?',
      status: 0,
    });
  });
});

describe('coreErrorText', () => {
  const err = (status: number, code?: string, message = 'raw message') =>
    new CoreError(message, status, code);

  it('uses the words of a known code, before the status', () => {
    expect(coreErrorText(err(409, 'CHAT_OFFER_EXPIRED'), 'fb')).toBe('The offer expired.');
    expect(coreErrorText(err(500, 'CHAT_BUSY'), 'fb')).toBe('It was changed by someone else. Try again.');
  });

  it('falls through to the status for a code that is not in the map', () => {
    expect(coreErrorText(err(404, 'SOMETHING_ELSE'), 'fb')).toBe('It no longer exists.');
  });

  it('explains 401, 403, 404 and 429', () => {
    expect(coreErrorText(err(401), 'fb')).toMatch(/access token expired/);
    expect(coreErrorText(err(403), 'fb')).toBe('You are not allowed to do this.');
    expect(coreErrorText(err(404), 'fb')).toBe('It no longer exists.');
    expect(coreErrorText(err(429), 'fb')).toMatch(/Too many tries/);
  });

  it('uses the message for 409 and 422', () => {
    expect(coreErrorText(err(409), 'fb')).toBe('raw message');
    expect(coreErrorText(err(422), 'fb')).toBe('raw message');
  });

  it('uses the fallback for other statuses and for anything that is not a CoreError', () => {
    expect(coreErrorText(err(500), 'fb')).toBe('fb');
    expect(coreErrorText(err(0), 'fb')).toBe('fb');
    expect(coreErrorText(new Error('x'), 'fb')).toBe('fb');
    expect(coreErrorText('text', 'fb')).toBe('fb');
  });
});

describe('offerIsGone', () => {
  it('is true for 404 and 409', () => {
    expect(offerIsGone(new CoreError('x', 404))).toBe(true);
    expect(offerIsGone(new CoreError('x', 409))).toBe(true);
  });

  it('is false for other statuses and for plain errors', () => {
    expect(offerIsGone(new CoreError('x', 500))).toBe(false);
    expect(offerIsGone(new CoreError('x', 0))).toBe(false);
    expect(offerIsGone(new Error('x'))).toBe(false);
  });
});
