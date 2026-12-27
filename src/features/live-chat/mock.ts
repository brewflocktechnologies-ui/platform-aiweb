// Mock conversations. The chat dashboard receives its conversations live over Centrifugo (it ships none), so these
// stand in for visitors who are on the site. Nothing here comes from a server.
import type { Conversation } from './types.ts';

const QUICK = [
  'How can I help you today?',
  'Let me check that for you.',
  'Is there anything else I can assist with?',
];
const AUTO = [
  'Thanks for the message! Let me check on my end.',
  'Sounds great, thank you!',
  'Perfect, that works for me.',
];

const visitor = (
  v: Partial<Conversation['visitor']> & Pick<Conversation['visitor'], 'email' | 'location'>,
) => ({
  localTime: '10:42 am local time',
  ipAddress: '203.0.113.24',
  os: 'Windows 11',
  browser: 'Chrome 131.0',
  device: 'Desktop',
  startedUrl: 'https://www.example.com/pricing',
  chattingTime: '4 m 12 s',
  tags: [],
  ...v,
});

export const MOCK_CONVERSATIONS: Conversation[] = [
  {
    id: 'live-1',
    name: 'Sarah Jenkins',
    title: 'Delivery question',
    status: 'online',
    unread: 2,
    quickReplies: QUICK,
    autoReplies: AUTO,
    visitor: visitor({
      email: 'sarah.jenkins@example.com',
      phone: '+1 415 555 0134',
      location: 'San Francisco, California, United States',
      localTime: '08:14 am local time',
      os: 'macOS 14.2',
      browser: 'Safari 17.2',
      device: 'MacBook Air',
      startedUrl: 'https://www.example.com/orders/delivery',
      chattingTime: '6 m 40 s',
      tags: ['lead'],
    }),
    notes: [
      {
        id: 'n1',
        author: 'Dan',
        text: 'Repeat customer, second delivery this year.',
        createdAt: 'Dec 20, 2026',
      },
    ],
    messages: [
      {
        id: 'a1',
        sender: 'agent',
        author: 'You',
        text: 'Hello! How can I help you today?',
        timestamp: '08:09 am',
      },
      {
        id: 'a2',
        sender: 'visitor',
        author: 'Sarah Jenkins',
        text: 'Hi, I need to update my delivery pin code before the courier arrives.',
        timestamp: '08:11 am',
      },
      {
        id: 'a3',
        sender: 'agent',
        author: 'You',
        text: 'Of course. What is the new pin code?',
        timestamp: '08:12 am',
      },
      { id: 'a4', sender: 'visitor', author: 'Sarah Jenkins', text: 'It is 94107.', timestamp: '08:13 am' },
      {
        id: 'a5',
        sender: 'visitor',
        author: 'Sarah Jenkins',
        text: 'And can the courier call me before arriving?',
        timestamp: '08:14 am',
      },
    ],
  },
  {
    id: 'live-2',
    name: 'Marcus Lee',
    title: 'Billing',
    status: 'online',
    unread: 0,
    quickReplies: QUICK,
    autoReplies: AUTO,
    visitor: visitor({
      email: 'marcus.lee@example.com',
      location: 'Singapore, Singapore',
      localTime: '11:42 pm local time',
      startedUrl: 'https://www.example.com/billing',
      chattingTime: '12 m 05 s',
      tags: ['billing'],
    }),
    notes: [],
    messages: [
      {
        id: 'b1',
        sender: 'visitor',
        author: 'Marcus Lee',
        text: 'I was charged twice for the annual plan.',
        timestamp: '11:30 pm',
      },
      {
        id: 'b2',
        sender: 'agent',
        author: 'You',
        text: 'Sorry about that, Marcus. Let me check your invoices.',
        timestamp: '11:31 pm',
      },
      {
        id: 'b3',
        sender: 'agent',
        author: 'You',
        text: 'I can see the duplicate. I have started a refund; it takes 3 to 5 working days.',
        timestamp: '11:38 pm',
      },
      {
        id: 'b4',
        sender: 'visitor',
        author: 'Marcus Lee',
        text: 'Great, thanks for the quick fix.',
        timestamp: '11:41 pm',
      },
    ],
  },
  {
    id: 'live-3',
    name: 'Priya Nair',
    title: 'Product support',
    status: 'online',
    unread: 0,
    quickReplies: QUICK,
    autoReplies: AUTO,
    visitor: visitor({
      email: 'priya.nair@example.com',
      location: 'Bengaluru, Karnataka, India',
      localTime: '09:12 pm local time',
      os: 'Android 14',
      browser: 'Chrome Mobile',
      device: 'Pixel 8',
      startedUrl: 'https://www.example.com/support/charger',
    }),
    notes: [],
    messages: [
      {
        id: 'c1',
        sender: 'visitor',
        author: 'Priya Nair',
        text: 'My charger shows a red light and the device does not charge.',
        timestamp: '09:05 pm',
      },
      {
        id: 'c2',
        sender: 'agent',
        author: 'You',
        text: 'Please unplug it for 30 seconds and plug it into a different socket.',
        timestamp: '09:07 pm',
      },
      {
        id: 'c3',
        sender: 'visitor',
        author: 'Priya Nair',
        text: 'Here is a photo of the light.',
        timestamp: '09:10 pm',
        attachments: [{ id: 'f1', name: 'charger-light.jpg', size: 482113, type: 'image/jpeg' }],
      },
    ],
  },
  {
    id: 'live-4',
    name: 'Daniel Okafor',
    title: 'Sales enquiry',
    status: 'online',
    unread: 1,
    quickReplies: QUICK,
    autoReplies: AUTO,
    visitor: visitor({
      email: 'daniel.okafor@example.com',
      location: 'Lagos, Nigeria',
      localTime: '04:20 pm local time',
      startedUrl: 'https://www.example.com/enterprise',
      chattingTime: '1 m 30 s',
      tags: ['lead', 'enterprise'],
    }),
    notes: [],
    messages: [
      {
        id: 'd1',
        sender: 'visitor',
        author: 'Daniel Okafor',
        text: 'Do you offer volume pricing for a team of 80 agents?',
        timestamp: '04:19 pm',
      },
    ],
  },
  {
    id: 'live-5',
    name: 'Elena Petrova',
    title: 'Account access',
    status: 'offline',
    unread: 0,
    quickReplies: QUICK,
    autoReplies: AUTO,
    visitor: visitor({
      email: 'elena.petrova@example.com',
      location: 'Sofia, Bulgaria',
      localTime: '06:48 pm local time',
      os: 'Windows 10',
      browser: 'Firefox 132.0',
      startedUrl: 'https://www.example.com/account/login',
      chattingTime: '9 m 02 s',
    }),
    notes: [],
    messages: [
      {
        id: 'e1',
        sender: 'visitor',
        author: 'Elena Petrova',
        text: 'I cannot sign in after resetting my password.',
        timestamp: '06:30 pm',
      },
      {
        id: 'e2',
        sender: 'agent',
        author: 'You',
        text: 'I have sent a new reset link. Please use the latest email only.',
        timestamp: '06:36 pm',
      },
      {
        id: 'e3',
        sender: 'visitor',
        author: 'Elena Petrova',
        text: 'That worked, thank you!',
        timestamp: '06:44 pm',
      },
    ],
  },
  {
    id: 'live-6',
    name: 'Tom Becker',
    title: 'New visitor',
    status: 'offline',
    unread: 0,
    quickReplies: QUICK,
    autoReplies: AUTO,
    visitor: visitor({
      email: 'tom.becker@example.com',
      location: 'Hamburg, Germany',
      localTime: '05:05 pm local time',
      startedUrl: 'https://www.example.com/',
      chattingTime: '0 m 20 s',
    }),
    notes: [],
    messages: [],
  },
];

/** Canned responses the agent can insert into the composer (same texts as the archives details panel). */
export { CANNED_RESPONSES } from '../archives/details.ts';

/** The visitor whose typing and message are simulated a few seconds after the page opens. */
export const SIMULATED_VISITOR = {
  conversationId: 'live-4',
  typingAfterMs: 3500,
  messageAfterMs: 6000,
  text: 'We would start with 80 seats and grow to 200 next year.',
};
