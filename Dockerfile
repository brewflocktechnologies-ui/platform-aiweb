# syntax=docker/dockerfile:1

# Stage 1: build the static site. The component library and the tokens come from GitHub Packages, so the build needs the
# registry token from the developer's ~/.npmrc. It is mounted as a BuildKit secret for the install only: it is never
# copied into an image layer (see docker-compose.yml, "secrets").
FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc pnpm install --frozen-lockfile
COPY . .
# The BFF base path is baked into the bundle ("" = mock data, sign-in accepts anything). The dev-only live chat is not
# part of a production build.
ARG VITE_BFF_BASE=""
ENV VITE_BFF_BASE=$VITE_BFF_BASE
RUN pnpm build

# Stage 2: nginx serves dist/ and nothing else. Runs as the unprivileged `nginx` user on port 8080.
FROM nginx:1.30.9-alpine
COPY nginx.conf /etc/nginx/nginx.conf
COPY --from=build /app/dist /usr/share/nginx/html
RUN chown -R nginx:nginx /var/cache/nginx
USER nginx
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
