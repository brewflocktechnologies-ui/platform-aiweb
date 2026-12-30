// Shapes follow the chat dashboard's live chat (conversation, message, visitor info). Mock data only.
export interface Attachment {
  id: string;
  name: string;
  size: number;
  type: string;
}

/** What the visitor's side has done with an agent message: it left (sent), reached the visitor (delivered) or was opened (read). */
export type Receipt = 'sent' | 'delivered' | 'read';

export interface Message {
  id: string;
  sender: 'agent' | 'visitor';
  author: string;
  text: string;
  timestamp: string;
  attachments?: Attachment[];
  /** Agent messages only; when absent (mock data) the message counts as delivered. */
  receipt?: Receipt;
  /** A message of this agent that core has not confirmed yet: being sent, or refused (`error` says why). */
  delivery?: 'sending' | 'failed';
  error?: string;
}

export type VisitorStatus = 'online' | 'offline';

export interface VisitorInfo {
  email: string;
  phone?: string;
  location: string;
  localTime: string;
  ipAddress: string;
  os: string;
  browser: string;
  device: string;
  startedUrl: string;
  chattingTime: string;
  tags: string[];
}

export interface ChatNote {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  name: string;
  title: string;
  status: VisitorStatus;
  unread: number;
  messages: Message[];
  quickReplies: string[];
  autoReplies: string[];
  visitor: VisitorInfo;
  notes: ChatNote[];
}
