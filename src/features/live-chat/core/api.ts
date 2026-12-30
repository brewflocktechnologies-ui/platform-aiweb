// Dev-only: the calls the chat dashboard makes to platform-core (`/api/v1/chat`), through the dev server's `/chat-api`
// proxy (vite.config.ts). The access token lives in memory only: never in a URL, in storage or in a log.
export const CHAT_API = '/chat-api/api/v1/chat';

export interface CoreSession {
  token: string;
  tenantId: string;
  workspaceId: string;
}

export class CoreError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

export interface CoreAgent {
  userId: string;
  status: string;
}

export interface CoreConversation {
  id: string;
  subject?: string;
  lifecycle: 'OPEN' | 'CLOSED';
  customer?: { contactId?: string; displayName?: string };
  inboxId?: string;
  lastMessageSeq?: number;
  lastMessageAt?: string;
  createdAt?: string;
  closedAt?: string;
  closeReason?: 'CUSTOMER_CLOSED' | 'AGENT_CLOSED' | 'SUPERVISOR_CLOSED';
  assignedAgentUserId?: string;
  /** The visitor's cursors: the highest message seq they have received and opened (0 when none). */
  peerLastReadSeq?: number;
  peerLastDeliveredSeq?: number;
}

export interface CoreOffer {
  id: string;
  conversationId: string;
  subject?: string;
  customerDisplayName?: string;
  /** When the offer runs out (ISO time): core takes it back and offers it to the next agent. */
  offerExpiresAt: string;
}

export interface CoreMessage {
  seq: number;
  senderType: 'CUSTOMER' | 'AGENT';
  body: string;
  createdAt: string;
}

export interface CoreMessagePage {
  items: CoreMessage[];
  hasMore: boolean;
}

export interface CoreRealtimeToken {
  token: string;
  expiresAt: string;
  endpoint: string;
}

export type CoreCall = <T = unknown>(method: string, path: string, body?: unknown) => Promise<T>;

/** A request function bound to one session; a non-2xx answer is a `CoreError`. */
export function coreClient(session: CoreSession): CoreCall {
  return async <T = unknown>(method: string, path: string, body?: unknown): Promise<T> => {
    let response: Response;
    try {
      response = await fetch(`${CHAT_API}${path}`, {
        method,
        headers: {
          authorization: `Bearer ${session.token}`,
          'x-tenant-id': session.tenantId,
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new CoreError('No answer from platform-core: is the stack running?', 0);
    }
    if (response.status === 204) return null as T;
    const data = (await response.json().catch(() => null)) as {
      code?: string;
      detail?: string;
      title?: string;
    } | null;
    if (response.ok) return data as T;
    const text = [response.status, data?.code, data?.detail ?? data?.title].filter(Boolean).join(' ');
    throw new CoreError(text, response.status, data?.code);
  };
}

/** The words for a 401: the pasted access token ran out. aiweb has no sign-in yet, so the way on is a new token. */
export const TOKEN_EXPIRED = 'Your access token expired. Connect again with a new one.';

/** The words for a 403 on the closed-chat list: only a supervisor (workspace admin) may list them. */
export const ARCHIVE_FORBIDDEN =
  'This token cannot list closed chats. The archive needs a workspace-admin (supervisor) token.';

/** What each refusal of platform-core means to the agent, in plain words (the same as the agent dashboard says). */
const WORDS: Record<string, string> = {
  CHAT_NOT_FOUND: 'It no longer exists, or you are not enrolled as an agent here.',
  CHAT_FORBIDDEN: 'You are not allowed to do this in this workspace.',
  CHAT_NOT_ASSIGNED: 'This conversation is not assigned to you.',
  CHAT_AGENT_NOT_ELIGIBLE: 'You cannot take this now: set yourself available first.',
  CHAT_CAPACITY_UNAVAILABLE: 'You have no free slot for another conversation.',
  CHAT_QUEUE_ENTRY_NOT_WAITING: 'Someone else already took this one.',
  CHAT_OFFER_EXPIRED: 'The offer expired.',
  CHAT_ASSIGNMENT_STATE_CONFLICT: 'This offer was already answered or taken by another agent.',
  CHAT_CONVERSATION_CLOSED: 'The conversation is closed.',
  CHAT_BUSY: 'It was changed by someone else. Try again.',
};

/** The words for a refusal: by its code, else by status, else `fallback`. */
export function coreErrorText(error: unknown, fallback: string): string {
  if (!(error instanceof CoreError)) return fallback;
  if (error.code && WORDS[error.code]) return WORDS[error.code]!;
  if (error.status === 401) return TOKEN_EXPIRED;
  if (error.status === 403) return 'You are not allowed to do this.';
  if (error.status === 404) return 'It no longer exists.';
  if (error.status === 409 || error.status === 422) return error.message;
  if (error.status === 429) return 'Too many tries just now. Wait a moment.';
  return fallback;
}

/** A refusal that means the offer is gone (answered by someone, taken back or never there), so it should leave the screen. */
export const offerIsGone = (error: unknown): boolean =>
  error instanceof CoreError && (error.status === 404 || error.status === 409);
