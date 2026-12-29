import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  AuthCard,
  AuthLayout,
  Button,
  Checkbox,
  Input,
  PasswordField,
} from '@brewflocktechnologies-ui/react-components';
import bot from '../assets/images/brewflock-bot.png';
import logo from '../assets/images/brewflock-logo.png';
import { useAuth } from '../auth.tsx';
import { IconEye, IconThemeMoon, IconThemeSun } from '../icons.tsx';
import { usePageTitle } from '../shell/pageTitle.ts';
import { setMode, useMode } from '../theme.ts';

const copy = {
  signin: {
    title: 'Meet your AI Support Team.',
    description: 'Autonomous triage, live human handoff, and cited answers in one calm workspace.',
    stats: [
      { value: '1.2s Avg Reply', label: 'Autonomous AI' },
      { value: '96.8% Accuracy', label: 'Cited Sources' },
    ],
    pageTitle: 'Log In',
    heading: 'Welcome Back',
    sub: 'Sign in to continue your AI workflow',
    submit: 'Log In →',
    pending: 'Logging in',
    providers: 'Or log in with',
    switchText: "Don't have an account?",
    switchLabel: 'Sign Up',
    switchTo: '/sign-up',
  },
  signup: {
    title: 'Build your AI Frontline.',
    description: 'Launch custom AI agents, organize knowledge, and collaborate in real time.',
    stats: [
      { value: '3 AI Agents', label: 'Ready to deploy' },
      { value: 'Live Inbox', label: 'Human handoff' },
    ],
    pageTitle: 'Sign Up',
    heading: 'Join Brewflock',
    sub: 'Create your workspace in under a minute',
    submit: 'Create Account →',
    pending: 'Creating account',
    providers: 'Or sign up with',
    switchText: 'Already have an account?',
    switchLabel: 'Log In',
    switchTo: '/sign-in',
  },
} as const;

export function SignInPage({ mode }: Readonly<{ mode: 'signin' | 'signup' }>) {
  const { signIn } = useAuth();
  const theme = useMode();
  const navigate = useNavigate();
  const t = copy[mode];
  usePageTitle(t.pageTitle);
  const [email, setEmail] = useState('');
  const [pending, setPending] = useState(false);

  async function enter(address = email) {
    setPending(true);
    await signIn(address || 'alex@brewflock.ai');
    await navigate('/tenants');
  }
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void enter();
  }

  return (
    <AuthLayout
      mode={mode}
      brand="Brewflock"
      actions={
        <Button
          variant="ghost"
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          icon={theme === 'dark' ? <IconThemeSun /> : <IconThemeMoon />}
          onClick={() => setMode(theme === 'dark' ? 'light' : 'dark')}
        />
      }
      hero={{
        title: t.title,
        description: t.description,
        stats: t.stats,
        illustration: (
          <span className="grid size-56 place-items-center">
            <img src={bot} alt="Brewflock AI bot" className="size-full object-contain" />
          </span>
        ),
      }}
    >
      <AuthCard
        title={t.heading}
        headingLevel={1}
        description={t.sub}
        logo={
          <span className="grid size-12 place-items-center overflow-hidden rounded-medium border border-stroke-1 bg-surface-card p-xxs">
            <img src={logo} alt="Brewflock" className="size-full object-contain" />
          </span>
        }
        submitLabel={t.submit}
        pending={pending}
        pendingLabel={t.pending}
        onSubmit={onSubmit}
        dividerLabel={t.providers}
        providers={['Google', 'GitHub', 'SSO'].map((name) => ({
          id: name.toLowerCase(),
          label: name,
          onClick: () => void enter(),
        }))}
        footer={
          <p>
            {t.switchText}{' '}
            <Link
              to={t.switchTo}
              className="font-semibold text-brand-foreground underline underline-offset-4"
            >
              {t.switchLabel}
            </Link>
          </p>
        }
      >
        {mode === 'signup' ? <Input label="Full name" name="name" autoComplete="name" required /> : null}
        <Input
          label="Email or username"
          name="email"
          autoComplete="username"
          required
          defaultValue="alex@brewflock.ai"
          onChange={(event) => setEmail(event.target.value)}
        />
        <PasswordField
          label="Password"
          name="password"
          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          required
          showLabel="Show password"
          hideLabel="Hide password"
          showIcon={<IconEye />}
          hideIcon={<IconEye />}
        />
        {mode === 'signin' ? (
          <Checkbox label="Remember me" name="remember" className="[&_[data-slot=field-label]]:py-0.5" />
        ) : null}
      </AuthCard>
    </AuthLayout>
  );
}
