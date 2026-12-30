// Mock conversations. The chat dashboard receives its conversations live over Centrifugo (it ships none), so these
// stand in for visitors who are on the site. Nothing here comes from a server.
import type { Attachment, Conversation, Message } from './types.ts';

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

type Visitor = Parameters<typeof visitor>[0];

/** One message; `agent` and `said` below fix who speaks. */
const message = (
  id: string,
  sender: Message['sender'],
  author: string,
  text: string,
  timestamp: string,
  attachments?: Attachment[],
): Message => ({ id, sender, author, text, timestamp, ...(attachments ? { attachments } : {}) });
const agent = (id: string, text: string, timestamp: string): Message =>
  message(id, 'agent', 'You', text, timestamp);
const said =
  (author: string) =>
  (id: string, text: string, timestamp: string, attachments?: Attachment[]): Message =>
    message(id, 'visitor', author, text, timestamp, attachments);

type Chat = Pick<Conversation, 'id' | 'name' | 'title' | 'status'> &
  Partial<Pick<Conversation, 'unread' | 'notes' | 'messages'>> & { readonly visitor: Visitor };

/** A conversation with what every mock one shares: the quick and automatic replies, no notes, nothing unread. */
const chat = ({ visitor: v, unread = 0, notes = [], messages = [], ...rest }: Chat): Conversation => ({
  ...rest,
  unread,
  quickReplies: QUICK,
  autoReplies: AUTO,
  visitor: visitor(v),
  notes,
  messages,
});

const sarah = said('Sarah Jenkins');
const marcus = said('Marcus Lee');
const priya = said('Priya Nair');
const daniel = said('Daniel Okafor');
const elena = said('Elena Petrova');

export const MOCK_CONVERSATIONS: Conversation[] = [
  chat({
    id: 'live-1',
    name: 'Sarah Jenkins',
    title: 'Delivery question',
    status: 'online',
    unread: 2,
    visitor: {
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
    },
    notes: [
      {
        id: 'n1',
        author: 'Dan',
        text: 'Repeat customer, second delivery this year.',
        createdAt: 'Dec 20, 2026',
      },
    ],
    messages: [
      agent('a1', 'Hello! How can I help you today?', '08:09 am'),
      sarah('a2', 'Hi, I need to update my delivery pin code before the courier arrives.', '08:11 am'),
      agent('a3', 'Of course. What is the new pin code?', '08:12 am'),
      sarah('a4', 'It is 94107.', '08:13 am'),
      sarah('a5', 'And can the courier call me before arriving?', '08:14 am'),
    ],
  }),
  chat({
    id: 'live-2',
    name: 'Marcus Lee',
    title: 'Billing',
    status: 'online',
    visitor: {
      email: 'marcus.lee@example.com',
      location: 'Singapore, Singapore',
      localTime: '11:42 pm local time',
      startedUrl: 'https://www.example.com/billing',
      chattingTime: '12 m 05 s',
      tags: ['billing'],
    },
    messages: [
      marcus('b1', 'I was charged twice for the annual plan.', '11:30 pm'),
      agent('b2', 'Sorry about that, Marcus. Let me check your invoices.', '11:31 pm'),
      agent(
        'b3',
        'I can see the duplicate. I have started a refund; it takes 3 to 5 working days.',
        '11:38 pm',
      ),
      marcus('b4', 'Great, thanks for the quick fix.', '11:41 pm'),
    ],
  }),
  chat({
    id: 'live-3',
    name: 'Priya Nair',
    title: 'Product support',
    status: 'online',
    visitor: {
      email: 'priya.nair@example.com',
      location: 'Bengaluru, Karnataka, India',
      localTime: '09:12 pm local time',
      os: 'Android 14',
      browser: 'Chrome Mobile',
      device: 'Pixel 8',
      startedUrl: 'https://www.example.com/support/charger',
    },
    messages: [
      priya('c1', 'My charger shows a red light and the device does not charge.', '09:05 pm'),
      agent('c2', 'Please unplug it for 30 seconds and plug it into a different socket.', '09:07 pm'),
      priya('c3', 'Here is a photo of the light.', '09:10 pm', [
        { id: 'f1', name: 'charger-light.jpg', size: 482113, type: 'image/jpeg' },
      ]),
    ],
  }),
  chat({
    id: 'live-4',
    name: 'Daniel Okafor',
    title: 'Sales enquiry',
    status: 'online',
    unread: 1,
    visitor: {
      email: 'daniel.okafor@example.com',
      location: 'Lagos, Nigeria',
      localTime: '04:20 pm local time',
      startedUrl: 'https://www.example.com/enterprise',
      chattingTime: '1 m 30 s',
      tags: ['lead', 'enterprise'],
    },
    messages: [daniel('d1', 'Do you offer volume pricing for a team of 80 agents?', '04:19 pm')],
  }),
  chat({
    id: 'live-5',
    name: 'Elena Petrova',
    title: 'Account access',
    status: 'offline',
    visitor: {
      email: 'elena.petrova@example.com',
      location: 'Sofia, Bulgaria',
      localTime: '06:48 pm local time',
      os: 'Windows 10',
      browser: 'Firefox 132.0',
      startedUrl: 'https://www.example.com/account/login',
      chattingTime: '9 m 02 s',
    },
    messages: [
      elena('e1', 'I cannot sign in after resetting my password.', '06:30 pm'),
      agent('e2', 'I have sent a new reset link. Please use the latest email only.', '06:36 pm'),
      elena('e3', 'That worked, thank you!', '06:44 pm'),
    ],
  }),
  chat({
    id: 'live-6',
    name: 'Tom Becker',
    title: 'New visitor',
    status: 'offline',
    visitor: {
      email: 'tom.becker@example.com',
      location: 'Hamburg, Germany',
      localTime: '05:05 pm local time',
      startedUrl: 'https://www.example.com/',
      chattingTime: '0 m 20 s',
    },
  }),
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
