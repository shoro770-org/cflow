# Production image (ADR 0001, 0002, 0014): one container; the Node server also serves the built web app.
# Secrets are never baked in: configuration comes from environment variables at start (ADR 0005).
FROM node:22-slim AS base
# pnpm is installed in the image (pinned to the version of package.json) so the container never downloads it at start.
RUN npm install -g pnpm@10.28.0
WORKDIR /app

FROM base AS build
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json ./
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
COPY packages/domain/package.json packages/domain/
COPY packages/contracts/package.json packages/contracts/
COPY e2e/package.json e2e/
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm --filter @cflow/web build

FROM build AS run
ENV NODE_ENV=production
ENV PORT=10000
ENV WEB_DIST_DIR=/app/apps/web/dist
USER node
EXPOSE 10000
# The release step (migrations in one transaction, pre-release backup, control totals) runs before the server starts.
# The server process does not get the connection of the role that owns the tables (ADR 0023).
CMD ["sh", "-c", "pnpm --filter @cflow/server release && exec env -u RELEASE_DATABASE_URL pnpm --filter @cflow/server start"]
