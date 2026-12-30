// Ported from the chat dashboard's archives feature. Mock data, except in development live mode (see coreArchive.ts).
export interface PreChatFormData {
  name?: string;
  email?: string;
  [key: string]: string | undefined;
}

export interface ChatMessage {
  id: string;
  sender: 'agent' | 'visitor' | 'system';
  author: string;

  initials?: string;
  text?: string;
  timestamp: string;
  type?: 'text' | 'pre-chat-form' | 'system-closed';
  formData?: PreChatFormData;
}

export interface CustomerInfo {
  id: string;
  name: string;
  email: string;
  initials: string;

  localTime: string;
  location: string;
  allChatsCount: number;
}

export interface ChatInfo {
  chatId: string;
  chattingTime: string;
  startedAt: string;
  startedUrl: string;
  group: string;
}

export interface TechInfo {
  ipAddress: string;
  os: string;
  browser: string;
  device: string;
}

export interface ArchivedChat {
  id: string;
  customerName: string;
  date: string;
  timestamp: string;
  agent: string;
  snippet: string;
  messageCount: number;
  tags: string[];
  customer: CustomerInfo;
  chatInfo: ChatInfo;
  preChatForm: PreChatFormData;
  technology: TechInfo;
  messages: ChatMessage[];
  /** Live (platform-core) chats only: how far the transcript got, and when the chat closed, for ordering. */
  transcript?: { state: 'idle' | 'loading' | 'ready' | 'error'; error?: string };
  closedAtMs?: number;
  previousChatId?: string;
  nextChatId?: string;
}
