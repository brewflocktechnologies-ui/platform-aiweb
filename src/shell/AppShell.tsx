import { useLocation, useNavigate, NavLink, Outlet } from 'react-router';
import {
  Button,
  DashboardLayout,
  Select,
  Sidebar,
  ToastProvider,
  Toaster,
  Topbar,
  type SidebarSection,
} from '@brewflocktechnologies-ui/react-components';
import logo from '../assets/images/brewflock-logo.png';
import { useAuth } from '../auth.tsx';
import {
  IconLogout,
  IconNavAiAgents,
  IconNavAuditTrail,
  IconNavChannels,
  IconNavGlobe,
  IconNavOrganizations,
  IconNavTenants,
  IconNavUsers,
  IconNavWorkspaces,
  IconThemeMoon,
  IconThemeSun,
} from '../icons.tsx';
import { selectedTenant, update, useStore } from '../mock/store.ts';
import { setMode, useMode } from '../theme.ts';
import { navEntries, subScreens } from './nav.ts';

const icons: Record<string, React.ReactNode> = {
  '/tenants': <IconNavTenants />,
  '/channels': <IconNavChannels />,
  '/orgs': <IconNavOrganizations />,
  '/workspaces': <IconNavWorkspaces />,
  '/tenant-channels': <IconNavGlobe />,
  '/users': <IconNavUsers />,
  '/ai-agents': <IconNavAiAgents />,
  '/audit': <IconNavAuditTrail />,
};

function BrandLogo() {
  return <img src={logo} alt="" className="size-full rounded-xs object-contain" />;
}

export function AppShell() {
  const { session, mock, signOut } = useAuth();
  const mode = useMode();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const tenants = useStore((s) => s.tenants);
  const tenant = useStore(selectedTenant);
  const usersCount = useStore((s) => s.users.filter((u) => u.tenantId === s.selectedTenantId).length);

  const sub = subScreens[pathname];
  const current = navEntries.find(
    (entry) => pathname === entry.path || pathname.startsWith(`${entry.path}/`),
  );
  const platformScope = current?.section !== 'tenant' && !(sub && sub.parent !== '/tenants');

  const sections: SidebarSection[] = (['platform', 'tenant'] as const).map((section) => ({
    id: section,
    label: section === 'platform' ? 'Platform' : 'Manage tenants',
    items: navEntries
      .filter((entry) => entry.section === section)
      .map((entry) => ({
        label: entry.label,
        icon: icons[entry.path],
        href: entry.path,
        active: current?.path === entry.path || sub?.parent === entry.path,
        count: entry.path === '/users' ? usersCount : undefined,
        // The router link, so a click does not reload the page.
        render: <NavLink to={entry.path} />,
      })),
  }));

  const crumb = sub
    ? [
        { label: 'Platform', href: '/tenants' },
        { label: navEntries.find((e) => e.path === sub.parent)?.label ?? 'Tenants', href: sub.parent },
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
            switcherSection="tenant"
            switcher={
              collapsed ? undefined : (
                <Select
                  label="Active tenant"
                  value={tenant?.id ?? null}
                  onValueChange={(value) => {
                    if (value) update((draft) => void (draft.selectedTenantId = value));
                  }}
                  options={tenants
                    .filter((t) => t.status !== 'Archived')
                    .map((t) => ({ value: t.id, label: t.name }))}
                />
              )
            }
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
                ? {
                    label: `Back to ${navEntries.find((e) => e.path === sub.parent)?.label ?? 'Tenants'}`,
                    onClick: () => navigate(sub.parent),
                  }
                : undefined
            }
            scope={
              platformScope
                ? { label: 'Platform scope', tone: 'success' }
                : { label: tenant ? `${tenant.name} scope` : 'Tenant scope', tone: 'info' }
            }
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
        <Outlet />
      </DashboardLayout>
      <Toaster label="Notifications" closeLabel="Dismiss" />
    </ToastProvider>
  );
}
