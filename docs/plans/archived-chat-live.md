# Archived chat on real data (plan)

Status: **plan only, nothing built.** Written 2026-12-29 after an analysis of `platform-core` docs and `platform-db` migrations (read, not run against the stack).

## Goal

The **Archived chat** page (`src/pages/ArchivedChatPage.tsx`, `src/features/archives/`) shows real closed conversations from platform-core, behaves like a production archive list, and never loses data. Today it runs on mock data (`MOCK_ARCHIVED_CHATS`) that resets on reload.

## What is true today

- **Closed chats are kept.** Closing sets `lifecycle = CLOSED`, `closed_at`, `close_reason`; the conversation and its messages stay in `platform.chat_conversation` and `platform.chat_message`. No database role has DELETE and nothing is purged (`platform-core/docs/chat/DECISIONS.md`: retention and erasure "deferred"). The 7-day limit in the docs is the NATS event stream only, not the source of truth.
- **An agent cannot list their closed chats.** `GET /agents/me/conversations` returns only chats with an ACTIVE assignment to the caller. Closing releases the assignment, so a closed chat drops out of it.
- **A supervisor can.** `GET /workspaces/{ws}/conversations?lifecycle=CLOSED&inboxId&limit&beforeId` needs `chat.supervise` (WORKSPACE_ADMIN). Newest `last_message_at` first; indexed per inbox (`ix_chat_conversation_inbox`).
- **Transcripts are readable** by current or former assignees and supervisors: `GET /workspaces/{ws}/conversations/{id}/messages`.
- **Live signal:** a `conversation.closed` event arrives over Centrifugo.

## Gaps (core has no answer yet)

| Need                                                 | State                                                                  | Owner                                                                                             |
| ---------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Agent's own closed chats                             | no endpoint                                                            | platform-core, platform-db (index on assignments by agent)                                        |
| Total count                                          | none (the mock page shows one)                                         | platform-core (or show "N+")                                                                      |
| Search by text; filters by date, agent, close reason | none                                                                   | platform-db (full-text index), platform-core                                                      |
| Visitor email, location, tags, pre-chat form         | not stored; core returns `customer.displayName` only                   | out of scope until core has them                                                                  |
| Agent name                                           | only an id (`GET /agents` needs configure/supervise)                   | platform-core                                                                                     |
| Notes and tags that persist                          | notes are browser-only today                                           | platform-db, platform-core, platform-aiweb                                                        |
| Retention and erasure                                | nobody can delete; storage unbounded (accepted in the security review) | decision first, then platform-db / platform-core                                                  |
| Production sign-in                                   | aiweb live mode is dev-only with a pasted 15-minute token              | platform-bff; web apps call `/bff`, never core directly (BFF proxying of chat routes not checked) |

## Phases

### Phase 1: supervisor archive, platform-aiweb only

No backend change. Works with a workspace-admin token in dev live mode.

1. Hold the Connect session in one shared place (today it is local state in `ChatPage`) so Chat and Archived chat use the same connection.
2. `useCoreArchive(session)`: list `lifecycle=CLOSED` newest first, 20 per page with "Load more" (`beforeId`), per inbox then merged by `lastMessageAt`; load a transcript when a chat is opened; map to the existing `ArchivedChat` shape (unavailable fields show "-", message count from `lastMessageSeq`).
3. States: loading, empty, error with Retry, expired token. Refresh when the page opens and on `conversation.closed`.
4. Search box filters the loaded chats only (say so in the UI).
5. Mock stays the default; live mode stays `import.meta.env.DEV` only.
6. Tests (hook, mapping, page states) and a browser run: close a chat in Chat, see it in Archived chat with its transcript, reload, still there.

Done when: closed chats and transcripts show from core, survive a reload and a new token, and `pnpm check` equivalents pass (eslint, tsc, prettier `--end-of-line auto`, `pnpm test:coverage`, `pnpm build`).

### Phase 2: agent archive, platform-core and platform-db, then aiweb

1. platform-db: index for "conversations where agent X was an assignee, by `last_message_at`"; full-text index on message body.
2. platform-core: `GET /agents/me/conversations?lifecycle=CLOSED&limit&beforeId` (and filters: date range, close reason, inbox, text query), a count, agent display name on each item. Document in `docs/chat/API.md`; keep RLS and tenant rules.
3. platform-aiweb: switch the archive to it for normal agents; keep the supervisor list for admins; real server-side search and a real total.

### Phase 3: notes, tags, retention and the BFF

1. platform-db and platform-core: persisted notes and tags per conversation.
2. Decide a retention and erasure policy (who may delete, after how long, erasure on request) and implement it.
3. platform-bff: confirm or add the chat routes; aiweb signs in through the BFF so tokens refresh and none reaches the browser.

## Risks and open decisions

- Phase 1 helps only supervisors; a normal agent sees an empty archive until Phase 2.
- A workspace-wide list is per inbox (index), so many inboxes mean several requests.
- Retention policy is a product and legal decision, not only code.
- Each repo's change goes on its own branch from the latest `origin/dev` (or `origin/main` if there is no `dev`), with its own pull request, "Depends on" noted; `platform-db` merges first.

## Not decided yet

- Start with Phase 1 (supervisor, aiweb only) or go straight to the Phase 2 core change.
- Whether the archive should show only the connected agent's chats or the whole workspace for supervisors.
