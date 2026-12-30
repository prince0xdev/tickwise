# The website and, for trying it out, the test server.
#   docker build -t tickwise-web .                     the website
#   docker build -t tickwise-test-api --target test-api .   the test server
ARG NODE_IMAGE=node:22-slim

FROM ${NODE_IMAGE} AS build
ENV NEXT_TELEMETRY_DISABLED=1 COREPACK_ENABLE_DOWNLOAD_PROMPT=0
WORKDIR /tickwise
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/web/package.json apps/web/
COPY packages/core/package.json packages/core/
RUN pnpm install --frozen-lockfile --filter "@tickwise/web..."
COPY packages/core packages/core
COPY apps/web apps/web
# The documentation shows them.
COPY ROADMAP.md ROADMAP.fr.md CHANGELOG.md ./
RUN TICKWISE_STANDALONE=1 pnpm --filter @tickwise/web build

# Keeps everything in memory. For trying Tickwise, never for real data.
FROM ${NODE_IMAGE} AS test-api
ENV HOST=0.0.0.0 PORT=8000
WORKDIR /tickwise
COPY . .
USER node
EXPOSE 8000
CMD ["sh", "-c", "if [ -d data ]; then exec node tools/mock-api.mjs --data data; else exec node tools/mock-api.mjs; fi"]

FROM ${NODE_IMAGE} AS web
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
WORKDIR /tickwise
COPY --from=build --chown=node:node /tickwise/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /tickwise/apps/web/.next/static apps/web/.next/static
COPY --from=build --chown=node:node /tickwise/apps/web/public apps/web/public
COPY LICENSE ./
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=3 CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/sign-in`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "apps/web/server.js"]
