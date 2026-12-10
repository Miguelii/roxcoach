FROM node:24-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable
WORKDIR /repo

FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY . .
RUN pnpm install --offline --frozen-lockfile --ignore-scripts --filter "@roxcoach/sync-engine..."
RUN pnpm --filter @roxcoach/sync-engine build
RUN pnpm --filter @roxcoach/sync-engine deploy --prod --legacy /deploy

FROM node:24-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /deploy/package.json ./package.json
COPY --from=build /deploy/node_modules ./node_modules
COPY --from=build /repo/apps/sync-engine/dist ./dist
USER node
EXPOSE 3001
CMD ["node", "dist/server.js"]
