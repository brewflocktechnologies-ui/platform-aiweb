import { Navigate, Outlet, Route, Routes } from 'react-router';
import { useAuth } from './auth.tsx';
import { AgentsPage } from './pages/AgentsPage.tsx';
import { SignInPage } from './pages/SignInPage.tsx';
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
      <Route path="/sign-in" element={session ? <Navigate to="/" replace /> : <SignInPage />} />
      <Route element={<RequireSession />}>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/tenants" replace />} />
          <Route path="tenants" element={<TenantsPage />} />
          <Route path="agents" element={<AgentsPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
