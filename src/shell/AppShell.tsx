import { Archive, MessageSquare } from 'lucide-react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import {
  Button,
  DashboardLayout,
  Sidebar,
  Toaster,
  ToastProvider,
  Topbar,
  type SidebarSection,
} from '@brewflocktechnologies-ui/react-components';
import logo from '../assets/images/brewflock-logo.png';
import { CoreSessionsProvider } from '../features/live-chat/core/CoreSessions.tsx';
import { ErrorBoundary } from './ErrorBoundary.tsx';
import { useAuth } from '../auth.tsx';
import { IconLogout, IconNavChannels, IconNavTenants, IconThemeMoon, IconThemeSun } from '../icons.tsx';
import { setMode, useMode } from '../theme.ts';
import { navEntries, subScreens } from './nav.ts';
import { usePageTitle } from './pageTitle.ts';

const icons: Record<string, React.ReactNode> = {
  '/tenants': <IconNavTenants />,
  '/channels': <IconNavChannels />,
  '/chat': <MessageSquare size={16} aria-hidden />,
  '/archived-chat': <Archive size={16} aria-hidden />,
};

function BrandLogo() {
  return <img src={logo} alt="" className="size-full rounded-small object-contain" />;
}

export function AppShell() {
  const { session, mock, signOut } = useAuth();
  const mode = useMode();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const sub = subScreens[pathname];
  const current = navEntries.find(
    (entry) => pathname === entry.path || pathname.startsWith(`${entry.path}/`),
  );
  const parent = sub ? navEntries.find((entry) => entry.path === sub.parent) : undefined;
  usePageTitle(sub?.label ?? current?.label ?? 'Tenants');

  const sections: SidebarSection[] = [
    {
      id: 'platform',
      label: 'Platform',
      items: navEntries.map((entry) => ({
        label: entry.label,
        icon: icons[entry.path],
        href: entry.path,
        active: current?.path === entry.path || sub?.parent === entry.path,
        // The router link, so a click does not reload the page.
        render: <NavLink to={entry.path} />,
      })),
    },
  ];

  const crumb = sub
    ? [
        { label: 'Platform', href: '/tenants' },
        { label: parent?.label ?? 'Tenants', href: sub.parent },
        { label: sub.label },
      ]
    : [{ label: 'Platform', href: '/tenants' }, { label: current?.label ?? 'Tenants' }];

  return (
    <ToastProvider>
      <DashboardLayout
        skipLabel="Skip to main content"
        sidebar={({ collapsed, setCollapsed }) => (
          <Sidebar
            label="Primary"
            brand={{ logo: <BrandLogo />, name: 'Brewflock' }}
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
                    action: { label: 'Log out', icon: <IconLogout />, onClick: signOut },
                  }
                : undefined
            }
          />
        )}
        topbar={
          <Topbar
            breadcrumb={{ label: 'Breadcrumb', items: crumb }}
            back={
              sub
                ? { label: `Back to ${parent?.label ?? 'Tenants'}`, onClick: () => void navigate(sub.parent) }
                : undefined
            }
            scope={{ label: 'Platform scope', tone: 'success' }}
            actions={
              <>
                {mock ? <span className="sr-only">Mock data</span> : null}
                <Button
                  variant="ghost"
                  aria-label={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                  icon={mode === 'dark' ? <IconThemeSun /> : <IconThemeMoon />}
                  onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}
                />
              </>
            }
          />
        }
      >
        {/* Keyed by page: leaving a failed page by the menu clears the error */}
        {/* Above the keyed boundary: a dev connection to platform-core outlives going to another page */}
        <CoreSessionsProvider>
          <ErrorBoundary key={pathname} what="this page">
            <Outlet />
          </ErrorBoundary>
        </CoreSessionsProvider>
      </DashboardLayout>
      <Toaster label="Notifications" closeLabel="Dismiss" />
    </ToastProvider>
  );
}
