import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TOKEN_EXPIRED } from './api.ts';
import { SessionExpired } from './SessionExpired.tsx';

const token = () => screen.getByLabelText(/New agent access token/);

describe('SessionExpired', () => {
  it('says the session expired, as an alert, and that the chats stay', () => {
    render(<SessionExpired onReconnect={vi.fn()} />);
    const alert = screen.getByRole('alert', { name: 'Session expired' });
    expect(alert).toHaveTextContent(TOKEN_EXPIRED);
    expect(alert).toHaveTextContent('Your chats and unsent messages stay as they are.');
  });

  it('reconnects with the trimmed token', async () => {
    const onReconnect = vi.fn();
    render(<SessionExpired onReconnect={onReconnect} />);
    await userEvent.type(token(), '  new-token  ');
    await userEvent.click(screen.getByRole('button', { name: 'Reconnect' }));
    expect(onReconnect).toHaveBeenCalledTimes(1);
    expect(onReconnect).toHaveBeenCalledWith('new-token');
    expect(screen.queryByText('Paste a token.')).not.toBeInTheDocument();
  });

  it('asks for a token when only spaces were typed, and does not reconnect', async () => {
    const onReconnect = vi.fn();
    render(<SessionExpired onReconnect={onReconnect} />);
    await userEvent.type(token(), '   ');
    await userEvent.click(screen.getByRole('button', { name: 'Reconnect' }));
    expect(screen.getByText('Paste a token.')).toBeInTheDocument();
    expect(onReconnect).not.toHaveBeenCalled();
  });

  it('asks for a token when the form is submitted empty', () => {
    const onReconnect = vi.fn();
    render(<SessionExpired onReconnect={onReconnect} />);
    fireEvent.submit(screen.getByRole('alert', { name: 'Session expired' }));
    expect(screen.getByText('Paste a token.')).toBeInTheDocument();
    expect(onReconnect).not.toHaveBeenCalled();
  });

  it('clears the message once a token is sent', async () => {
    const onReconnect = vi.fn();
    render(<SessionExpired onReconnect={onReconnect} />);
    fireEvent.submit(screen.getByRole('alert', { name: 'Session expired' }));
    await userEvent.type(token(), 'abc');
    await userEvent.click(screen.getByRole('button', { name: 'Reconnect' }));
    expect(screen.queryByText('Paste a token.')).not.toBeInTheDocument();
    expect(onReconnect).toHaveBeenCalledWith('abc');
  });

  it('says what stays, as given, instead of the chat default', () => {
    render(
      <SessionExpired onReconnect={vi.fn()} keeps="The closed chats already loaded stay as they are." />,
    );
    const alert = screen.getByRole('alert', { name: 'Session expired' });
    expect(alert).toHaveTextContent('The closed chats already loaded stay as they are.');
    expect(alert).not.toHaveTextContent('unsent messages');
  });
});
