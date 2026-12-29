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

## Docker

The production build (mock data; the live chat exists only in `pnpm dev`) runs as a container behind the platform's gateway, after `node platform-local/platform.mjs start`:

```powershell
docker compose up --build -d
```

Open `http://aiweb.platform.localhost`. nginx serves `dist/` as an unprivileged user on port 8080; no port is published, Traefik is the only way in. The build installs the GitHub Packages libraries with your user-level `~/.npmrc`, passed as a build secret and never stored in an image (another file: `NPMRC_FILE`). `VITE_BFF_BASE` is a build argument.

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
