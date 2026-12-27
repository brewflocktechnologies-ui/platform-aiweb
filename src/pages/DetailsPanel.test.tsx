import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderScreen } from '../test/render.tsx';
import { ArchivedChatPage } from './ArchivedChatPage.tsx';
import { ChatPage } from './ChatPage.tsx';

/** A wide screen: the details panel starts open, as it does from 1500px. */
const wideScreen = () =>
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        matches: true,
        media: query,
        onchange: null,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
        dispatchEvent: () => false,
      }) as MediaQueryList,
  );

describe.each([
  ['Chat', () => renderScreen('/chat', <ChatPage />)],
  ['Archived chat', () => renderScreen('/archived-chat', <ArchivedChatPage />)],
])('%s details panel on a wide screen (mock data)', (_name, render) => {
  afterEach(() => vi.restoreAllMocks());

  it('starts open, hides, and reopens on the section picked in the rail', async () => {
    wideScreen();
    const user = userEvent.setup({ delay: null });
    render();
    expect(screen.queryByRole('button', { name: 'Open Details Panel' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Hide Details Panel' }));
    expect(screen.queryByRole('button', { name: 'Hide Details Panel' })).not.toBeInTheDocument();
    const rail = screen.getByRole('button', { name: 'Open Details Panel' });
    expect(rail).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Apps & Integrations' }));
    expect(screen.getByRole('tab', { name: 'Apps & Integrations', selected: true })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Hide Details Panel' })).toBeInTheDocument();
  });
});
