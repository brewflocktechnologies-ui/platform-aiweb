import { Button } from '@brewflocktechnologies-ui/react-components';
import { ChatView } from '../features/live-chat/ChatView.tsx';
import type { CoreSession } from '../features/live-chat/core/api.ts';
import { ConnectPanel } from '../features/live-chat/core/ConnectPanel.tsx';
import { useCoreSessions } from '../features/live-chat/core/CoreSessions.tsx';
import { OfferPopup } from '../features/live-chat/core/OfferPopup.tsx';
import { SessionExpired } from '../features/live-chat/core/SessionExpired.tsx';
import { useCoreChat } from '../features/live-chat/core/useCoreChat.ts';
import { useLiveChat } from '../features/live-chat/useLiveChat.ts';

/** The mock chat: mock conversations with a simulated visitor; in development a panel connects it to a local platform-core. */
function MockChat({ onConnect }: { readonly onConnect?: (session: CoreSession) => void }) {
  const chat = useLiveChat();
  return <ChatView chat={chat}>{onConnect ? <ConnectPanel onConnect={onConnect} /> : null}</ChatView>;
}

/** Dev only: the agent's own conversations from platform-core, kept current by Centrifugo. */
function CoreChat({
  session,
  onDisconnect,
  onReconnect,
}: {
  readonly session: CoreSession;
  readonly onDisconnect: () => void;
  readonly onReconnect: (token: string) => void;
}) {
  const chat = useCoreChat(session);
  const live = chat.state.value === 'live';
  const failed =
    chat.expired ||
    Boolean(chat.error) ||
    chat.state.value === 'disconnected' ||
    chat.state.value === 'revoked';
  // The header says only Live, Connecting or Error; the detail is behind the info icon
  const detail = [
    live ? 'Connected to platform-core' : `Connection: ${chat.state.value}`,
    chat.state.why && `Reason: ${chat.state.why}`,
    chat.error && `Error: ${chat.error}`,
  ]
    .filter(Boolean)
    .join('. ');
  return (
    <ChatView
      chat={chat}
      badge={failed ? 'Error' : live ? 'Live' : 'Connecting'}
      badgeTone={failed ? 'danger' : live ? 'success' : 'warning'}
      badgeDetail={detail}
      emptyText="Connected as an agent. When a visitor starts a chat you get an offer to accept here."
    >
      {chat.expired ? <SessionExpired onReconnect={onReconnect} /> : null}
      <OfferPopup
        offers={chat.offers}
        notice={chat.notice}
        onAccept={chat.acceptOffer}
        onDecline={chat.declineOffer}
        onDismissNotice={chat.dismissNotice}
        status={chat.status}
        onGoAvailable={chat.goAvailable}
      />
      <div className="absolute bottom-m start-m z-20 group-data-[pane=thread]/chat:max-lg:hidden">
        <Button type="button" variant="secondary" onClick={onDisconnect}>
          Disconnect
        </Button>
      </div>
    </ChatView>
  );
}

/**
 * Chat: the chat dashboard's live chat. By default it runs on mock conversations and says so. In development
 * (`pnpm dev`) it can instead connect to a local platform-core with an agent's token and talk to the chat widget over Centrifugo.
 */
export function ChatPage() {
  const { chat: session, setChat: setSession } = useCoreSessions();
  if (session)
    return (
      <CoreChat
        session={session}
        onDisconnect={() => setSession(null)}
        // Same chats, new token: the session object changes, the screen and its state stay
        onReconnect={(token) => setSession({ ...session, token })}
      />
    );
  return <MockChat onConnect={import.meta.env.DEV ? setSession : undefined} />;
}
