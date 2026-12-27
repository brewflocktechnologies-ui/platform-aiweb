import { Navigate, Outlet, Route, Routes } from 'react-router';
import { useAuth } from './auth.tsx';
import { AddUserPage } from './pages/AddUserPage.tsx';
import { AiAgentsPage } from './pages/AiAgentsPage.tsx';
import { AiOnboardingPage } from './pages/AiOnboardingPage.tsx';
import { ArchivedPage } from './pages/ArchivedPage.tsx';
import { AuditPage } from './pages/AuditPage.tsx';
import { ChannelsCataloguePage } from './pages/ChannelsCataloguePage.tsx';
import { ChannelWizardPage } from './pages/ChannelWizardPage.tsx';
import { OrgsPage } from './pages/OrgsPage.tsx';
import { SignInPage } from './pages/SignInPage.tsx';
import { TenantChannelsPage } from './pages/TenantChannelsPage.tsx';
import { TenantOnboardingPage } from './pages/TenantOnboardingPage.tsx';
import { TenantsPage } from './pages/TenantsPage.tsx';
import { UsersPage } from './pages/UsersPage.tsx';
import { WorkspacesPage } from './pages/WorkspacesPage.tsx';
import { AppShell } from './shell/AppShell.tsx';

function RequireSession() {
  const { session } = useAuth();
  return session ? <Outlet /> : <Navigate to="/sign-in" replace />;
}

export function App() {
  const { session } = useAuth();
  return (
    <Routes>
      <Route path="/sign-in" element={session ? <Navigate to="/" replace /> : <SignInPage mode="signin" />} />
      <Route path="/sign-up" element={session ? <Navigate to="/" replace /> : <SignInPage mode="signup" />} />
      <Route element={<RequireSession />}>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/tenants" replace />} />
          <Route path="tenants" element={<TenantsPage />} />
          <Route path="tenants/new" element={<TenantOnboardingPage />} />
          <Route path="channels" element={<ChannelsCataloguePage />} />
          <Route path="orgs" element={<OrgsPage />} />
          <Route path="workspaces" element={<WorkspacesPage />} />
          <Route path="tenant-channels" element={<TenantChannelsPage />} />
          <Route path="channels/new" element={<ChannelWizardPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="users/new" element={<AddUserPage />} />
          <Route path="ai-agents" element={<AiAgentsPage />} />
          <Route path="ai-agents/new" element={<AiOnboardingPage />} />
          <Route path="archived" element={<ArchivedPage />} />
          <Route path="audit" element={<AuditPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
