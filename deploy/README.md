# Running the backend on a server

The backend is published as a Docker image for amd64 and arm64:
`ghcr.io/herohade/hackatum2026-server`. GitHub Actions builds it
(`.github/workflows/ci.yml`) after the tests pass and a vulnerability
scan finds no fixable critical or high issues.

The production checklist (Android release, Raspberry Pi with a Cloudflare
Tunnel, going public) is in [PRODUCTION.md](PRODUCTION.md).

| Tag | What |
|---|---|
| `latest` | the newest `master` |
| `master-<sha>` | one exact `master` commit |
| `1.2.3`, `1.2`, `1` | releases: push a git tag `v1.2.3` |


**Free hosting:** [ORACLE.md](ORACLE.md) sets it up on an Oracle Cloud Always Free server, with cloudflared, nightly backups and moving the data from another machine.
## Start it

```sh
cp .env.example .env
docker compose up -d
docker compose logs -f server
```

It listens on `127.0.0.1:8787`. Put your reverse proxy in front (below), then
build the app with `EXPO_PUBLIC_API_URL=https://<your domain>`.

The image runs as an unprivileged user on a read-only filesystem with no Linux
capabilities. There is no shell inside it (distroless), so `docker compose exec`
won't give you one.

**Private repository:** the image is private too. Either log in once on the
server (`echo <token> | docker login ghcr.io -u <github user> --password-stdin`,
with a token that has `read:packages`), or make the package public on GitHub
under *Packages → hackatum2026-server → Package settings*.

### Portainer

*Stacks → Add stack → Web editor*: paste `docker-compose.yml` as it is. Every
variable has a default, so no `.env` is needed; to change one, add it under
*Environment variables* (`IMAGE_TAG`, `BIND`). For a private image, add
`ghcr.io` under *Registries* first, with your GitHub user and a token that has
`read:packages`.

## Reverse proxy

The proxy must pass WebSocket upgrades through for `/realtime` (live updates)
and allow uploads of a few MB (court photos).

The rate limits need the real client IP, which only the proxy knows.
`TRUST_PROXY` (in `.env`) says where the server reads it:

| Value | Reads | Use with |
|---|---|---|
| `1` (default) | the last entry of `X-Forwarded-For`, the one your proxy added | nginx, Traefik, a Cloudflare Tunnel straight to the server |
| `cloudflare` | `CF-Connecting-IP` | Cloudflare in front of another proxy (Cloudflare, then nginx, then the server) |

Use `cloudflare` only when Cloudflare is the only way in. Anyone who can reach
the server or your proxy directly could send that header themselves.

### nginx

```nginx
server {
    server_name sports.example.com;
    listen 443 ssl;
    # ssl_certificate ... (certbot or your own)

    client_max_body_size 10m;

    location / {
        proxy_pass http://127.0.0.1:8787;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        # Live updates stay open; the server pings every 25 s.
        proxy_read_timeout 120s;
    }
}
```

### cloudflared

In the tunnel's ingress, point your hostname at `http://localhost:8787`.
WebSockets work without extra settings, and Cloudflare adds the client's address
to `X-Forwarded-For`, which the default `TRUST_PROXY=1` reads. If cloudflared
runs in Docker on the same host, put it on the compose network and use
`http://server:8787`: the published port only listens on `127.0.0.1`, which
another container cannot reach.

## Data and backups

Everything lives in the `server-data` volume: `munich-sports.db` (SQLite) and
`photos/`. To back it up while it runs:

```sh
docker run --rm -v deploy_server-data:/data -v "$PWD":/backup alpine \
  tar czf /backup/server-data-$(date +%F).tgz -C /data .
```

(`docker volume ls` shows the volume's exact name.)

## Update

```sh
docker compose pull && docker compose up -d
```

Database changes are migrated when the server starts (`server/src/db.ts`).
