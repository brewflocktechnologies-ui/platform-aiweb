import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CoreOffer } from './api.ts';
import { OfferPopup } from './OfferPopup.tsx';

const NOW = Date.parse('2026-01-01T10:00:00Z');
const offer = (id: string, extra: Partial<CoreOffer> = {}): CoreOffer => ({
  id,
  conversationId: `c-${id}`,
  subject: 'Where is my order?',
  customerDisplayName: 'Ada',
  offerExpiresAt: new Date(NOW + 30_000).toISOString(),
  ...extra,
});

function setup(offers: CoreOffer[], notice = '', status = 'AVAILABLE') {
  const onAccept = vi.fn().mockResolvedValue(undefined);
  const onDecline = vi.fn().mockResolvedValue(undefined);
  const onDismissNotice = vi.fn();
  const onGoAvailable = vi.fn().mockResolvedValue(undefined);
  const view = render(
    <OfferPopup
      offers={offers}
      notice={notice}
      onAccept={onAccept}
      onDecline={onDecline}
      onDismissNotice={onDismissNotice}
      status={status}
      onGoAvailable={onGoAvailable}
    />,
  );
  return { ...view, onAccept, onDecline, onDismissNotice, onGoAvailable };
}

describe('OfferPopup', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it('renders nothing with no offers and no notice', () => {
    const { container } = setup([]);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows who, what about and the countdown, and no timer is left without offers', () => {
    const { unmount } = setup([offer('o-1')]);
    const card = screen.getByRole('region', { name: 'Chat offer from Ada' });
    expect(card).toHaveTextContent('New chat: Ada');
    expect(card).toHaveTextContent('Where is my order?');
    expect(card).toHaveTextContent('Expires in 30 s');
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('falls back to "A visitor" and "No subject"', () => {
    setup([offer('o-1', { customerDisplayName: undefined, subject: undefined })]);
    const card = screen.getByRole('region', { name: 'Chat offer from A visitor' });
    expect(card).toHaveTextContent('No subject');
  });

  it('counts down every second and drops an offer whose time ran out', () => {
    setup([offer('o-1', { offerExpiresAt: new Date(NOW + 2000).toISOString() })]);
    expect(screen.getByText('Expires in 2 s')).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(1000));
    expect(screen.getByText('Expires in 1 s')).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(1000));
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });

  it('does not show an offer already out of time', () => {
    const { container } = setup([offer('o-1', { offerExpiresAt: new Date(NOW - 5000).toISOString() })]);
    expect(container).toBeEmptyDOMElement();
  });

  it('calls the handlers with the offer', async () => {
    const o = offer('o-1');
    const { onAccept, onDecline } = setup([o]);
    await userEvent.click(screen.getByRole('button', { name: 'Accept chat from Ada' }));
    expect(onAccept).toHaveBeenCalledWith(o);
    await userEvent.click(screen.getByRole('button', { name: 'Decline chat from Ada' }));
    expect(onDecline).toHaveBeenCalledWith(o);
  });

  it('disables both buttons while answering, ignores a second click, then enables them again', async () => {
    let finish: () => void = () => undefined;
    const onAccept = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    render(
      <OfferPopup
        offers={[offer('o-1'), offer('o-2', { customerDisplayName: 'Bob' })]}
        notice=""
        onAccept={onAccept}
        onDecline={vi.fn().mockResolvedValue(undefined)}
        onDismissNotice={vi.fn()}
        status="AVAILABLE"
        onGoAvailable={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    const accept = screen.getByRole('button', { name: 'Accept chat from Ada' });
    await userEvent.click(accept);
    expect(accept).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Decline chat from Ada' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Accept chat from Bob' })).toBeEnabled();
    await userEvent.click(accept);
    expect(onAccept).toHaveBeenCalledTimes(1);
    await act(async () => finish());
    expect(accept).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Decline chat from Ada' })).toBeEnabled();
  });

  it('ignores an answer that is already pending, even if the click gets through the disabled button', async () => {
    const onAccept = vi.fn(() => new Promise<void>(() => undefined));
    render(
      <OfferPopup
        offers={[offer('o-1')]}
        notice=""
        onAccept={onAccept}
        onDecline={vi.fn().mockResolvedValue(undefined)}
        onDismissNotice={vi.fn()}
        status="AVAILABLE"
        onGoAvailable={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    const accept = screen.getByRole('button', { name: 'Accept chat from Ada' });
    await userEvent.click(accept);
    expect(accept).toBeDisabled();
    // force the click through: the guard in the handler must still hold
    accept.removeAttribute('disabled');
    act(() => accept.click());
    expect(onAccept).toHaveBeenCalledTimes(1);
  });

  it.each(['AWAY', 'BREAK', 'Offline'])(
    'says the agent is %s and offers to set available',
    async (status) => {
      const { onGoAvailable } = setup([], '', status);
      expect(screen.getByRole('status')).toHaveTextContent(
        `You are set to ${status.toLowerCase()}, so you get no new chat offers.`,
      );
      await userEvent.click(screen.getByRole('button', { name: 'Set available' }));
      expect(onGoAvailable).toHaveBeenCalledTimes(1);
    },
  );

  it('shows no status banner when available, and shows it next to offers', () => {
    const { unmount } = setup([offer('o-1')]);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    unmount();
    setup([offer('o-1')], '', 'AWAY');
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Chat offer from Ada' })).toBeInTheDocument();
  });

  it('shows the notice as an alert and dismisses it, even with no offers', async () => {
    const { onDismissNotice } = setup([], 'The offer expired.');
    expect(screen.getByRole('alert')).toHaveTextContent('The offer expired.');
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(onDismissNotice).toHaveBeenCalledTimes(1);
  });
});
