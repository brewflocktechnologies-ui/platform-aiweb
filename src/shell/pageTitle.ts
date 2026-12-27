import { useEffect } from 'react';

/** The product name, the same as the <title> in index.html. */
export const APP_NAME = 'Support Platform';

/** The tab title for a screen, "Tenants | Support Platform", so a screen reader announces the change when the route does. */
export function pageTitle(page: string) {
  return `${page} | ${APP_NAME}`;
}

/** Sets the document title to the screen's name while it is shown. */
export function usePageTitle(page: string) {
  useEffect(() => {
    document.title = pageTitle(page);
  }, [page]);
}
