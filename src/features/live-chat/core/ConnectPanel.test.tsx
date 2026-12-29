import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConnectPanel } from './ConnectPanel.tsx';

const open = () => userEvent.click(screen.getByRole('button', { name: 'Connect to platform-core (dev)' }));
const fill = async (token: string, tenant: string, workspace: string) => {
  if (token) await userEvent.type(screen.getByLabelText(/Agent access token/), token);
  if (tenant) await userEvent.type(screen.getByLabelText(/Tenant id/), tenant);
  if (workspace) await userEvent.type(screen.getByLabelText(/Workspace id/), workspace);
};

describe('ConnectPanel', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('prefills the tenant and workspace from the dev environment, so only the token is typed', async () => {
    vi.stubEnv('VITE_CHAT_TENANT_ID', 'tenant-env');
    vi.stubEnv('VITE_CHAT_WORKSPACE_ID', 'ws-env');
    const onConnect = vi.fn();
    render(<ConnectPanel onConnect={onConnect} />);
    await open();
    expect(screen.getByLabelText(/Tenant id/)).toHaveValue('tenant-env');
    expect(screen.getByLabelText(/Workspace id/)).toHaveValue('ws-env');
    await fill('tok', '', '');
    await userEvent.click(screen.getByRole('button', { name: 'Connect' }));
    expect(onConnect).toHaveBeenCalledExactlyOnceWith({
      token: 'tok',
      tenantId: 'tenant-env',
      workspaceId: 'ws-env',
    });
  });

  it('opens and closes the form', async () => {
    render(<ConnectPanel onConnect={vi.fn()} />);
    expect(screen.queryByRole('form', { name: 'Connect to platform-core' })).not.toBeInTheDocument();
    await open();
    expect(screen.getByRole('form', { name: 'Connect to platform-core' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('form', { name: 'Connect to platform-core' })).not.toBeInTheDocument();
  });

  it('connects with the trimmed values', async () => {
    const onConnect = vi.fn();
    render(<ConnectPanel onConnect={onConnect} />);
    await open();
    await fill('  tok  ', ' tenant-1 ', 'ws-1 ');
    await userEvent.click(screen.getByRole('button', { name: 'Connect' }));
    expect(onConnect).toHaveBeenCalledExactlyOnceWith({
      token: 'tok',
      tenantId: 'tenant-1',
      workspaceId: 'ws-1',
    });
  });

  it.each([
    ['token', ['', 't', 'w']],
    ['tenant id', ['k', '   ', 'w']],
    ['workspace id', ['k', 't', '   ']],
  ] as const)('does not connect when the %s is blank', async (_name, [token, tenant, workspace]) => {
    const onConnect = vi.fn();
    render(<ConnectPanel onConnect={onConnect} />);
    await open();
    await fill(token, tenant, workspace);
    // the fields are required; submit the form directly so the script check is what is tested
    screen
      .getByRole('form', { name: 'Connect to platform-core' })
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(onConnect).not.toHaveBeenCalled();
  });

  it('asks for a supervisor token, and says what it is for', async () => {
    render(<ConnectPanel who="supervisor" onConnect={vi.fn()} />);
    await open();
    expect(screen.getByLabelText(/Supervisor access token/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Agent access token/)).not.toBeInTheDocument();
    expect(screen.getByText(/lists the closed chats/)).toBeInTheDocument();
  });

  it('connects with a supervisor token', async () => {
    const onConnect = vi.fn();
    render(<ConnectPanel who="supervisor" onConnect={onConnect} />);
    await open();
    await userEvent.type(screen.getByLabelText(/Supervisor access token/), 'sup');
    await userEvent.type(screen.getByLabelText(/Tenant id/), 't-1');
    await userEvent.type(screen.getByLabelText(/Workspace id/), 'w-1');
    await userEvent.click(screen.getByRole('button', { name: 'Connect' }));
    expect(onConnect).toHaveBeenCalledWith({ token: 'sup', tenantId: 't-1', workspaceId: 'w-1' });
  });

  it('asks for an agent token by default', async () => {
    render(<ConnectPanel onConnect={vi.fn()} />);
    await open();
    expect(screen.getByLabelText(/Agent access token/)).toBeInTheDocument();
    expect(screen.getByText(/signs in as an agent/)).toBeInTheDocument();
  });
});
