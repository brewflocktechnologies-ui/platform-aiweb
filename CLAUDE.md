# platform-aiweb

React 19 SPA (Vite, TypeScript, React Router, TanStack Query) for the platform dashboard. `README.md` covers running it.

- **Mock data only**, with one development-only exception: the Chat page's "Connect to platform-core (dev)" panel
  (`src/features/live-chat/core/`) talks to a local platform-core and Centrifugo with a pasted agent token. Say so
  wherever it matters; never present mocked behaviour as real. No backend change from here, and the live
  mode is inactive in a production build (its panel shows only when `import.meta.env.DEV`).
- **UI comes from `@brewflocktechnologies-ui/react-components`**, styled by `@brewflocktechnologies-ui/design-tokens`.
  Use the library's components; use token utilities, no literal colours or sizes. Fix a component in its own repository
  (`platform-atomic-reactcomponents`) and release; do not patch it here.
- Use pnpm and keep `pnpm-lock.yaml` in step. No secret, registry line or token in a committed file.
- Run `pnpm check` before committing; report a gate as passing only if you ran it. Do not disable a rule, skip a test or
  add `@ts-ignore` to get green.
- `src/pages` one component per route; `src/shell` the layout; `src/mock` mock data.
