import { Bot, Building2, LogOut, Moon, Sun } from 'lucide-react';
import { NavLink, Outlet, useLocation } from 'react-router';
import {
  Button,
  DashboardLayout,
  Sidebar,
  Topbar,
  type SidebarSection,
} from '@brewflocktechnologies-ui/react-components';
import { useAuth } from '../auth.tsx';
import { setMode, useMode } from '../theme.ts';

const icon = { 'aria-hidden': true, size: 16 } as const;

const pages = [
  { path: '/tenants', label: 'Tenants', icon: <Building2 {...icon} /> },
  { path: '/agents', label: 'AI agents', icon: <Bot {...icon} /> },
] as const;

export function AppShell() {
  const { session, mock, signOut } = useAuth();
  const mode = useMode();
  const { pathname } = useLocation();
  const current = pages.find((page) => pathname.startsWith(page.path)) ?? pages[0];

  const sections: SidebarSection[] = [
    {
      id: 'manage',
      label: 'Manage',
      items: pages.map((page) => ({
        label: page.label,
        icon: page.icon,
        href: page.path,
        active: pathname.startsWith(page.path),
        // The router link, so a click does not reload the page.
        render: <NavLink to={page.path} />,
      })),
    },
  ];

  return (
    <DashboardLayout
      skipLabel="Skip to main content"
      sidebar={({ collapsed, setCollapsed }) => (
        <Sidebar
          label="Primary"
          brand={{
            logo: <Building2 {...icon} />,
            name: 'Support Platform',
          }}
          sections={sections}
          collapsed={collapsed}
          onCollapsedChange={setCollapsed}
          collapseLabel="Collapse sidebar"
          expandLabel="Expand sidebar"
          user={
            session
              ? {
                  name: session.name,
                  secondary: session.role,
                  action: { label: 'Sign out', icon: <LogOut {...icon} />, onClick: signOut },
                }
              : undefined
          }
          userMenu={[{ id: 'sign-out', label: 'Sign out', icon: <LogOut {...icon} />, onSelect: signOut }]}
        />
      )}
      topbar={
        <Topbar
          breadcrumb={{
            label: 'Breadcrumb',
            items: [{ label: 'Platform', href: '/' }, { label: current.label }],
          }}
          scope={mock ? { label: 'Mock data', tone: 'warning' } : undefined}
          actions={
            <Button
              variant="ghost"
              aria-label={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              icon={mode === 'dark' ? <Sun {...icon} /> : <Moon {...icon} />}
              onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}
            />
          }
        />
      }
    >
      <Outlet />
    </DashboardLayout>
  );
}
