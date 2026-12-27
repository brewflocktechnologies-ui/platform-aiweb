# platform-aiweb

React single-page app for the support platform's dashboard. It is built from the published component library
(`@brewflocktechnologies-ui/react-components`) and styled by the design tokens
(`@brewflocktechnologies-ui/design-tokens`).

**Everything is mock data.** `VITE_BFF_BASE` is empty in `.env.example`: sign-in accepts any credentials and the
tenants and agents come from `src/mock/data.ts`. Nothing mocked is a security boundary. The real sign-in goes through
`platform-bff`.

## Run

```powershell
pnpm install
pnpm dev        # http://localhost:5173
pnpm check      # lint, typecheck, tests, build
```

The `@brewflocktechnologies-ui` packages come from GitHub Packages. The registry line and a read token belong in your
user-level `~/.npmrc`, never in this repository.

## Structure

| Folder                  | Holds                                                                       |
| ----------------------- | --------------------------------------------------------------------------- |
| `src/pages`             | One component per route                                                     |
| `src/shell`             | The dashboard shell: sidebar, top bar, theme switch                         |
| `src/mock`              | Mock data, until a backend exists                                           |
| `src/styles`            | The one stylesheet: Tailwind, tokens, the library's theme                   |
| `build/design-fonts.ts` | Vite plugin: loads Brewflock Sans from the tokens package (no files copied) |

The tokens apply to `<html data-ds-system data-ds-mode>` (see `src/theme.ts`). Fix a component or token in its own
repository and release a new version; do not patch it here.
