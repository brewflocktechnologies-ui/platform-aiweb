import { useEffect, useState } from 'react';
import { Button } from '@brewflocktechnologies-ui/react-components';
import type { CoreOffer } from './api.ts';

interface Props {
  readonly offers: readonly CoreOffer[];
  /** Why the last answer failed, or that an offer ran out ("" when there is nothing to say). */
  readonly notice: string;
  readonly onAccept: (offer: CoreOffer) => Promise<unknown>;
  readonly onDecline: (offer: CoreOffer) => Promise<unknown>;
  readonly onDismissNotice: () => void;
  /** The agent's workforce status: only AVAILABLE gets offers (core sets AWAY after two offers run out). */
  readonly status: string;
  readonly onGoAvailable: () => Promise<unknown>;
}

export const secondsLeft = (offer: CoreOffer, now: number): number =>
  Math.max(0, Math.ceil((Date.parse(offer.offerExpiresAt) - now) / 1000));

/**
 * A new chat is offered to one agent at a time: the card says who, what about, and for how long, with Accept and Decline.
 * What happened to an offer that was taken by someone else or ran out is shown as a note, never silently dropped.
 */
export function OfferPopup({
  offers,
  notice,
  onAccept,
  onDecline,
  onDismissNotice,
  status,
  onGoAvailable,
}: Props) {
  const [now, setNow] = useState(() => Date.now());
  const [answering, setAnswering] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    if (offers.length === 0) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [offers.length]);

  const live = offers.filter((o) => secondsLeft(o, now) > 0);
  const away = status !== 'AVAILABLE';
  if (live.length === 0 && !notice && !away) return null;

  function answer(offer: CoreOffer, run: (o: CoreOffer) => Promise<unknown>) {
    if (answering.has(offer.id)) return;
    setAnswering((set) => new Set(set).add(offer.id));
    void run(offer).finally(() =>
      setAnswering((set) => {
        const next = new Set(set);
        next.delete(offer.id);
        return next;
      }),
    );
  }

  return (
    <div className="fixed end-m top-m z-30 flex w-80 flex-col gap-s" aria-live="polite">
      {live.map((offer) => {
        const who = offer.customerDisplayName || 'A visitor';
        const busy = answering.has(offer.id);
        return (
          <section
            key={offer.id}
            aria-label={`Chat offer from ${who}`}
            className="flex flex-col gap-s rounded-medium border border-stroke-1 bg-surface-card p-m shadow-8"
          >
            <div className="flex flex-col">
              <strong>New chat: {who}</strong>
              <span className="text-foreground-3">{offer.subject || 'No subject'}</span>
              <span className="text-foreground-3">Expires in {secondsLeft(offer, now)} s</span>
            </div>
            <div className="flex gap-s">
              <Button
                type="button"
                aria-label={`Accept chat from ${who}`}
                disabled={busy}
                onClick={() => answer(offer, onAccept)}
              >
                Accept
              </Button>
              <Button
                type="button"
                variant="secondary"
                aria-label={`Decline chat from ${who}`}
                disabled={busy}
                onClick={() => answer(offer, onDecline)}
              >
                Decline
              </Button>
            </div>
          </section>
        );
      })}
      {away ? (
        <div
          role="status"
          className="flex flex-col items-start gap-s rounded-medium border border-stroke-1 bg-surface-card p-m shadow-8"
        >
          <span>You are set to {status.toLowerCase()}, so you get no new chat offers.</span>
          <Button type="button" onClick={() => void onGoAvailable()}>
            Set available
          </Button>
        </div>
      ) : null}
      {notice ? (
        <div
          role="alert"
          className="flex flex-col items-start gap-s rounded-medium border border-stroke-1 bg-surface-card p-m shadow-8"
        >
          <span>{notice}</span>
          <Button type="button" variant="secondary" onClick={onDismissNotice}>
            Dismiss
          </Button>
        </div>
      ) : null}
    </div>
  );
}
