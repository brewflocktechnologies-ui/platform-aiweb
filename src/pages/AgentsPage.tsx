import { Plus } from 'lucide-react';
import { AgentCard, Button, PageHeader, type BadgeTone } from '@brewflocktechnologies-ui/react-components';
import { agents } from '../mock/data.ts';

const tone: Record<string, BadgeTone> = { Active: 'success', Draft: 'info', Paused: 'warning' };

export function AgentsPage() {
  return (
    <div className="flex flex-col gap-l">
      <PageHeader
        title="AI agents"
        description="The agents that answer for this tenant."
        actions={
          <Button variant="primary" icon={<Plus size={16} aria-hidden />}>
            Add AI agent
          </Button>
        }
      />
      <ul className="grid list-none grid-cols-1 gap-m p-0 md:grid-cols-2 xl:grid-cols-3">
        {agents.map((agent) => (
          <li key={agent.id}>
            <AgentCard
              name={agent.name}
              agentRole={agent.role}
              model={agent.model}
              status={agent.status}
              statusTone={tone[agent.status]}
              budgetLabel="Budget this month"
              budgetUsed={agent.budgetUsed}
              budgetCap={agent.budgetCap}
              formatBudget={(used, cap) => `$${used} / $${cap}`}
              toolsLabel="Tools"
              tools={agent.tools}
              details={[{ label: 'Scope', value: agent.scope }]}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
