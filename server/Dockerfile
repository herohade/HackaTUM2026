# Munich sports backend: Node + SQLite (node:sqlite) + WebSocket.
#
# Two stages:
# - deps: installs the production dependencies (only `ws`, plain JavaScript)
#   on the build machine's own architecture, so multi-arch builds don't need
#   emulation for npm.
# - runtime: Google's distroless Node image. No shell, no package manager,
#   runs as an unprivileged user (uid 65532). Node runs the TypeScript sources
#   directly (type stripping, Node >= 22.18), so there is no build step.
#
# Data (SQLite database and uploaded photos) lives in /data: mount a volume.
#
# The build context is the repository root (docker build -f server/Dockerfile .),
# because the server shares the app's court-data pipeline: osm.ts (which has no
# runtime imports) and the two bundled JSONs in mobile/src/data/, used by the
# GET /courts cache (src/courts-cache.ts).

ARG NODE_VERSION=22

FROM --platform=$BUILDPLATFORM node:${NODE_VERSION}-trixie-slim AS deps
WORKDIR /app
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund \
 && mkdir -p /data/photos

FROM gcr.io/distroless/nodejs${NODE_VERSION}-debian13:nonroot AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8787 \
    DB_PATH=/data/munich-sports.db \
    PHOTOS_DIR=/data/photos
COPY --from=deps --chown=nonroot:nonroot /data /data
COPY --from=deps /app/node_modules ./node_modules
COPY server/package.json ./package.json
COPY server/src ./src
# The court-data files src/courts-cache.ts reads via ../../mobile/… : from
# /app/src that resolves to /mobile, so the copies go to absolute /mobile/… .
COPY mobile/src/features/courts/osm.ts /mobile/src/features/courts/osm.ts
COPY mobile/src/data/city-courts.json /mobile/src/data/city-courts.json
COPY mobile/src/data/courts-snapshot.json /mobile/src/data/courts-snapshot.json
USER nonroot
VOLUME ["/data"]
EXPOSE 8787
# No curl in distroless: Node itself checks /health.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["/nodejs/bin/node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||8787)+'/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["--disable-warning=ExperimentalWarning", "src/index.ts"]
