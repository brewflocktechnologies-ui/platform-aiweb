import { Navigate, Outlet, Route, Routes } from 'react-router';
import { useAuth } from './auth.tsx';
import { ArchivedChatPage } from './pages/ArchivedChatPage.tsx';
import { ArchivedPage } from './pages/ArchivedPage.tsx';
import { ChatPage } from './pages/ChatPage.tsx';
import { ChannelsCataloguePage } from './pages/ChannelsCataloguePage.tsx';
import { SignInPage } from './pages/SignInPage.tsx';
import { TenantOnboardingPage } from './pages/TenantOnboardingPage.tsx';
import { TenantsPage } from './pages/TenantsPage.tsx';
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
          <Route path="chat" element={<ChatPage />} />
          <Route path="archived-chat" element={<ArchivedChatPage />} />
          <Route path="archived" element={<ArchivedPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
