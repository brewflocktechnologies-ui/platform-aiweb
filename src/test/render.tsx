import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { ToastProvider, Toaster } from '@brewflocktechnologies-ui/react-components';
import { CoreSessionsProvider } from '../features/live-chat/core/CoreSessions.tsx';

function Where() {
  const { pathname, search } = useLocation();
  return <output data-testid="where">{pathname + search}</output>;
}

/** Render a screen the way the shell does: in a router, with toasts and the dev core sessions, at `path`; other paths show only their address. */
export function renderScreen(path: string, element: React.ReactNode, routePath = path.split('?')[0] ?? '/') {
  return render(
    <ToastProvider>
      <CoreSessionsProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path={routePath} element={element} />
            <Route path="*" element={null} />
          </Routes>
          <Where />
        </MemoryRouter>
      </CoreSessionsProvider>
      <Toaster label="Notifications" closeLabel="Dismiss" />
    </ToastProvider>,
  );
}
