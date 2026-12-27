import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Moon, Sun } from 'lucide-react';
import {
  AuthCard,
  AuthLayout,
  Button,
  Callout,
  Input,
  PasswordField,
} from '@brewflocktechnologies-ui/react-components';
import { useAuth } from '../auth.tsx';
import { setMode, useMode } from '../theme.ts';

export function SignInPage() {
  const { mock, signIn } = useAuth();
  const mode = useMode();
  const [email, setEmail] = useState('');
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    await signIn(email);
  }

  return (
    <AuthLayout
      mode="signin"
      brand="Support Platform"
      actions={
        <Button
          variant="ghost"
          aria-label={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          icon={mode === 'dark' ? <Sun size={16} aria-hidden /> : <Moon size={16} aria-hidden />}
          onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}
        />
      }
      hero={{
        title: 'Meet your AI support team.',
        description: 'Autonomous triage, live human handoff and cited answers in one calm workspace.',
      }}
    >
      <AuthCard
        title="Welcome back"
        headingLevel={1}
        description="Sign in to continue"
        submitLabel="Sign in"
        pending={pending}
        pendingLabel="Signing in"
        onSubmit={onSubmit}
        error={
          mock ? (
            <Callout tone="warning" title="Mock sign-in">
              No backend is connected: any credentials are accepted, and nothing here is a security boundary.
            </Callout>
          ) : undefined
        }
      >
        <Input
          label="Email"
          type="email"
          name="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <PasswordField
          label="Password"
          name="password"
          autoComplete="current-password"
          required
          showLabel="Show password"
          hideLabel="Hide password"
          showIcon={<Eye size={16} aria-hidden />}
          hideIcon={<EyeOff size={16} aria-hidden />}
        />
      </AuthCard>
    </AuthLayout>
  );
}
