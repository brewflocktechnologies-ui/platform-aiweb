// Mock content of the details panel, ported from the chat dashboard. Nothing here comes from a server.
export interface AgentNote {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export const DEFAULT_NOTES: Record<string, AgentNote[]> = {
  'chat-5': [
    {
      id: 'note-1',
      author: 'Dan',
      text: 'Customer reached out regarding API integration. Follow-up email sent with docs.',
      createdAt: 'Mar 28, 2022',
    },
    {
      id: 'note-2',
      author: 'Support Bot',
      text: 'Transferred from BotEngine to live agent queue after lead qualification.',
      createdAt: 'Mar 28, 2022',
    },
  ],
};

export const CANNED_RESPONSES = [
  { title: 'Greeting & Welcome', text: 'Hello! Thanks for reaching out. How can I assist you today?' },
  {
    title: 'Lead Follow-up',
    text: 'We have logged your request and our sales team will reach out within 24 hours.',
  },
  { title: 'Chat Wrap-up', text: 'Is there anything else I can help you with today before we wrap up?' },
  {
    title: 'Documentation Link',
    text: 'You can review our API documentation at https://docs.chatplatform.dev',
  },
] as const;

export const TAG_FILTERS = ['lead', 'botengine-transfer'] as const;
