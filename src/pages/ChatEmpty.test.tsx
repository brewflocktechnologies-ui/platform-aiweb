import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderScreen } from '../test/render.tsx';
import { ChatPage } from './ChatPage.tsx';

describe('Chat when every conversation is resolved (mock data)', () => {
  it('shows the empty message and no composer or details rail', async () => {
    const user = userEvent.setup({ delay: null });
    renderScreen('/chat', <ChatPage />);
    for (let left = 6; left > 0; left -= 1) {
      await user.click(screen.getByRole('button', { name: 'More options' }));
      await user.click(await screen.findByRole('menuitem', { name: 'Resolve chat' }));
    }
    expect(
      screen.getByText('Live Chat Platform. Conversations appear here when visitors start a chat.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Open Details Panel' })).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /Message/ })).not.toBeInTheDocument();
  });
});
