import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { ToastProvider, Toaster } from '@brewflocktechnologies-ui/react-components';

function Where() {
  const { pathname, search } = useLocation();
  return <output data-testid="where">{pathname + search}</output>;
}

/** Render a screen the way the shell does: in a router, with toasts, at `path`; other paths show only their address. */
export function renderScreen(path: string, element: React.ReactNode, routePath = path.split('?')[0] ?? '/') {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={routePath} element={element} />
          <Route path="*" element={null} />
        </Routes>
        <Where />
      </MemoryRouter>
      <Toaster label="Notifications" closeLabel="Dismiss" />
    </ToastProvider>,
  );
}
