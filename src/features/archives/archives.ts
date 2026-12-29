import type { BadgeTone } from '@brewflocktechnologies-ui/react-components';
import type { ArchivedChat } from './types.ts';

export type SortOrder = 'newest' | 'oldest';

/** The tag colours of the chat dashboard, as our tone tokens. */
export const tagTone = (tag: string): BadgeTone => (tag === 'lead' ? 'warning' : 'info');

/** Search by customer, snippet, agent, date or tag; keep one tag if asked; newest or oldest first (by id, as the source does). */
export function filterChats(
  chats: readonly ArchivedChat[],
  search: string,
  tag: string | null,
  order: SortOrder,
) {
  const q = search.trim().toLowerCase();
  return chats
    .filter((chat) => {
      const matches =
        q === '' ||
        [chat.customerName, chat.snippet, chat.agent, chat.date].some((v) => v.toLowerCase().includes(q)) ||
        chat.tags.some((t) => t.toLowerCase().includes(q));
      return matches && (!tag || chat.tags.includes(tag));
    })
    .toSorted((a, b) => {
      // Live chats carry their closing time; the mock ones are ordered by id, as the source does
      const cmp =
        a.closedAtMs !== undefined && b.closedAtMs !== undefined
          ? a.closedAtMs - b.closedAtMs
          : a.id.localeCompare(b.id);
      return order === 'oldest' ? cmp : -cmp;
    });
}

export const closedText = (text: string | undefined, time: string): string =>
  text ?? `Archived - closed by agent • ${time}`;
