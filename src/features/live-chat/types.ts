// Shapes follow the chat dashboard's live chat (conversation, message, visitor info). Mock data only.
export interface Attachment {
  id: string;
  name: string;
  size: number;
  type: string;
}

export interface Message {
  id: string;
  sender: 'agent' | 'visitor';
  author: string;
  text: string;
  timestamp: string;
  attachments?: Attachment[];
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
