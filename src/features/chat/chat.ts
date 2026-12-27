import { log, update, type ChatMessage, type State, type Thread } from '../../mock/store.ts';

export type ComposerMode = 'reply' | 'note';

const find = (draft: State, id: string): Thread | undefined => draft.threads.find((t) => t.id === id);

const replaceThread = (draft: State, thread: Thread) => {
  draft.threads = draft.threads.map((t) => (t.id === thread.id ? thread : t));
};

/** Add a reply (to the customer) or an internal note to a conversation. A reply means it no longer waits for one. */
export function sendMessage(id: string, text: string, mode: ComposerMode): void {
  const body = text.trim();
  if (!body) return;
  update((draft) => {
    const thread = find(draft, id);
    if (!thread) return;
    const message: ChatMessage = { from: mode === 'note' ? 'note' : 'agent', text: body };
    replaceThread(draft, {
      ...thread,
      messages: [...thread.messages, message],
      ...(mode === 'reply' ? { status: 'AI Handling' as const, wait: 0 } : {}),
    });
    log(
      draft,
      mode === 'note' ? 'Chat note added' : 'Chat reply sent',
      `${thread.customer} › ${thread.channel}`,
    );
  });
}

export function resolveThread(id: string): void {
  update((draft) => {
    const thread = find(draft, id);
    if (!thread) return;
    replaceThread(draft, { ...thread, status: 'Resolved', wait: 0 });
    log(draft, 'Chat resolved', `${thread.customer} › ${thread.channel}`);
  });
}

export function archiveThread(id: string): void {
  update((draft) => {
    const thread = find(draft, id);
    if (!thread) return;
    replaceThread(draft, { ...thread, archived: true });
    log(draft, 'Chat archived', `${thread.customer} › ${thread.channel}`);
  });
}

export function restoreThread(id: string): void {
  update((draft) => {
    const thread = find(draft, id);
    if (!thread) return;
    replaceThread(draft, { ...thread, archived: false });
    log(draft, 'Chat restored', `${thread.customer} › ${thread.channel}`);
  });
}

export function deleteThread(id: string): void {
  update((draft) => {
    const thread = find(draft, id);
    if (!thread) return;
    draft.threads = draft.threads.filter((t) => t.id !== id);
    log(draft, 'Chat permanently deleted', `${thread.customer} › ${thread.channel}`);
  });
}
