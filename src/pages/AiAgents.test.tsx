import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '@brewflocktechnologies-ui/react-components';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { getState, resetStore } from '../mock/store.ts';
import { AiAgentsPage } from './AiAgentsPage.tsx';
import { AiOnboardingPage } from './AiOnboardingPage.tsx';

const renderApp = (path: string) =>
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/ai-agents" element={<AiAgentsPage />} />
          <Route path="/ai-agents/new" element={<AiOnboardingPage />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );

describe('AI agents list', () => {
  beforeEach(() => resetStore());

  it('lists the agents of the selected tenant only', () => {
    renderApp('/ai-agents');
    expect(screen.getByRole('heading', { level: 1, name: 'AI Agents — Tesla' })).toBeInTheDocument();
    expect(screen.getByText('Tesla Support Triage AI')).toBeInTheDocument();
    expect(screen.getByText('Charger Warranty & Refunds')).toBeInTheDocument();
    expect(screen.queryByText('Starlink Diagnostics AI')).not.toBeInTheDocument();
  });

  it('filters by search and shows the empty state', async () => {
    renderApp('/ai-agents');
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search AI agent' }), 'warranty');
    expect(screen.queryByText('Tesla Support Triage AI')).not.toBeInTheDocument();
    await userEvent.clear(screen.getByRole('searchbox', { name: 'Search AI agent' }));
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search AI agent' }), 'zzz');
    expect(screen.getByText('No matching AI agents.')).toBeInTheDocument();
  });

  it('pauses and resumes an agent and logs it', async () => {
    renderApp('/ai-agents');
    const row = screen.getByText('Tesla Support Triage AI').closest('tr') as HTMLElement;
    await userEvent.click(within(row).getByRole('button', { name: 'Pause' }));
    expect(getState().agents.find((a) => a.id === 'ai1')?.status).toBe('Paused');
    expect(getState().activity[0]?.action).toBe('Paused AI agent');
    await userEvent.click(within(row).getByRole('button', { name: 'Resume' }));
    expect(getState().agents.find((a) => a.id === 'ai1')?.status).toBe('Active');
  });

  it('edits an agent', async () => {
    renderApp('/ai-agents');
    await userEvent.click(screen.getByRole('button', { name: 'Edit AI agent Tesla Support Triage AI' }));
    const name = await screen.findByLabelText(/^Agent Name/);
    await userEvent.clear(name);
    await userEvent.type(name, 'Renamed Agent');
    await userEvent.click(screen.getByRole('button', { name: 'Save AI Agent' }));
    expect(getState().agents.find((a) => a.id === 'ai1')?.name).toBe('Renamed Agent');
    expect(await screen.findByText('Renamed Agent')).toBeInTheDocument();
  });

  it('archives an agent, lists it as archived and restores it', async () => {
    renderApp('/ai-agents');
    await userEvent.click(screen.getByRole('button', { name: 'Delete AI agent Charger Warranty & Refunds' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Archive AI Agent' }));
    expect(getState().agents.some((a) => a.id === 'ai2')).toBe(false);
    expect(getState().archived[0]?.kind).toBe('agent');
    await userEvent.click(screen.getByRole('button', { name: /Archived/ }));
    expect(await screen.findByText('Charger Warranty & Refunds')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Restore' }));
    expect(getState().agents.some((a) => a.id === 'ai2')).toBe(true);
  });
});

describe('AI agent onboarding', () => {
  beforeEach(() => resetStore());

  it('goes through the five steps and deploys the agent', async () => {
    renderApp('/ai-agents/new');
    expect(screen.getByRole('heading', { level: 1, name: 'AI Agent Onboarding' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: /Billing & Refunds Agent/ }));
    expect(screen.getByLabelText(/^Agent Name/)).toHaveValue('Billing & Refunds Agent');
    for (let i = 0; i < 3; i++) await userEvent.click(screen.getByRole('button', { name: 'Continue →' }));
    await userEvent.click(screen.getByRole('button', { name: 'Continue →' }));
    await userEvent.click(screen.getByRole('button', { name: '▶ Run Test' }));
    expect(screen.getByText('Sandbox Passed ✓')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Deploy AI Agent ✓' }));
    const created = getState().agents.find((a) => a.name === 'Billing & Refunds Agent');
    expect(created?.status).toBe('Active');
    expect(created?.tenantId).toBe('t_tesla');
    expect(getState().activity[0]?.action).toBe('Deployed AI agent');
  });

  it('saves as draft (kept paused: the store has no draft status)', async () => {
    renderApp('/ai-agents/new');
    for (let i = 0; i < 4; i++) await userEvent.click(screen.getByRole('button', { name: 'Continue →' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save as Draft' }));
    expect(getState().agents.find((a) => a.name === 'Support Triage Specialist')?.status).toBe('Paused');
  });

  it('Auto-Draft picks the template from the brief', async () => {
    renderApp('/ai-agents/new');
    const brief = screen.getByLabelText('Job Brief');
    await userEvent.clear(brief);
    await userEvent.type(brief, 'handle invoice refunds');
    await userEvent.click(screen.getByRole('button', { name: /Auto-Draft/ }));
    expect(screen.getByLabelText(/^Agent Name/)).toHaveValue('Billing & Refunds Agent');
  });

  it('edits an existing agent with ?edit=', async () => {
    renderApp('/ai-agents/new?edit=ai1');
    expect(screen.getByLabelText(/^Agent Name/)).toHaveValue('Tesla Support Triage AI');
    for (let i = 0; i < 4; i++) await userEvent.click(screen.getByRole('button', { name: 'Continue →' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save Agent Config' }));
    expect(getState().agents.filter((a) => a.id === 'ai1')).toHaveLength(1);
  });
});
