# Backend on Oracle Cloud (Always Free)

A free, permanent server for the backend: an ARM VM in Oracle's "Always Free"
tier, in Frankfurt. It runs the same Docker image as anywhere else, plus
cloudflared, so `https://hack.herohade.de` keeps working and the app needs no
change. Files: [`oracle/`](oracle/).

| What | Value |
|---|---|
| Region | Germany Central (Frankfurt), `eu-frankfurt-1` |
| Shape | `VM.Standard.A1.Flex`, 1 OCPU, 6 GB RAM (Always Free allows up to 4 OCPU / 24 GB in total) |
| Image | Canonical Ubuntu 24.04 (aarch64) |
| Disk | 50 GB boot volume (default; Always Free includes 200 GB) |
| Open ports | only SSH (22); the tunnel connects outwards |

## 1. Oracle account

1. https://signup.cloud.oracle.com → sign up. A credit card is needed to
   verify you; Always Free resources are never charged.
2. **Home region: Germany Central (Frankfurt).** It can't be changed later,
   and Always Free servers only exist in the home region.
3. **Recommended: upgrade to Pay As You Go** (*Billing & Cost Management →
   Upgrade and Manage Payment*). It stays free while you stay within the Always
   Free limits, and Oracle no longer reclaims free servers that look idle.
   Optional safety net: *Billing → Budgets → Create budget* of 1 € with an
   email alert.

## 2. Create the server

*Compute → Instances → Create instance*:

| Field | Value |
|---|---|
| Name | `meetball` |
| Image | *Change image* → Canonical Ubuntu → **24.04** |
| Shape | *Change shape* → Ampere → `VM.Standard.A1.Flex`, OCPUs **1**, memory **6 GB** |
| Networking | *Create new virtual cloud network* + *public subnet*, **Assign a public IPv4 address** |
| SSH keys | *Upload public key*: your `~/.ssh/id_ed25519.pub` (none yet? `ssh-keygen -t ed25519`) |
| Boot volume | default |

*Create*. If it says **"Out of capacity"**, Frankfurt's free ARM servers are
full for the moment: try another *availability domain* in the same dialog, or
again later (often works within a day).

Note the **public IP** on the instance page.

## 3. Prepare it

```sh
ssh ubuntu@<public-ip>

sudo apt update && sudo apt -y upgrade
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu
exit          # log out and in again, so docker works without sudo
ssh ubuntu@<public-ip>
docker run --rm hello-world
```

Security updates install themselves (Ubuntu's `unattended-upgrades` is on by
default).

## 4. Put the files on it

From your computer, in the repo:

```sh
ssh ubuntu@<public-ip> mkdir -p meetball
scp deploy/oracle/docker-compose.yml deploy/oracle/.env.example deploy/oracle/backup.sh ubuntu@<public-ip>:meetball/
```

On the server:

```sh
cd ~/meetball
cp .env.example .env
nano .env          # TUNNEL_TOKEN=<token>
chmod 600 .env
```

**The tunnel token:** Cloudflare dashboard → *Zero Trust → Networks → Tunnels*
→ the tunnel that serves `hack.herohade.de` → *Configure* → *Overview*: the
install command ends with `--token <long string>`. Use the same tunnel as now,
so DNS and the hostname stay as they are. Under *Public Hostname*, its service
must be `http://meetball-server:8787` (the container name in this compose file).

## 5. Move the data from the Raspberry Pi

Everything (database and photos) is one Docker volume. This causes a few
minutes of downtime.

**On the Pi:**

```sh
docker volume ls | grep server-data          # note the exact name, e.g. meetball_server-data
docker stop meetball-server                   # stop the backend (Portainer: stop the stack)
docker run --rm -v <volume-name>:/data:ro -v "$PWD":/backup alpine \
  tar czf /backup/server-data.tgz -C /data .
```

Also stop the Pi's **cloudflared** now. Two connectors on one tunnel share the
traffic, and the Pi's backend is stopped.

Copy the file to the new server (e.g. via your computer):

```sh
scp pi@<pi-address>:server-data.tgz .
scp server-data.tgz ubuntu@<public-ip>:meetball/
```

**On the Oracle server:**

```sh
cd ~/meetball
docker compose pull
docker compose create                          # creates the volume meetball_server-data
docker run --rm -v meetball_server-data:/data -v "$PWD":/backup alpine \
  sh -c 'tar xzf /backup/server-data.tgz -C /data && chown -R 65532:65532 /data'
docker compose up -d
docker compose logs -f                         # Ctrl+C to stop watching
```

(The image runs as user 65532, hence the `chown`.)

## 6. Check

- `https://hack.herohade.de/health` answers `{"ok":true}`.
- Log in with an existing account in the app: the data is there.
- Photos load, and live updates work (check in on one phone, the other sees it).

Then remove the backend and cloudflared from the Pi for good (Portainer:
delete the stack; keep `server-data.tgz` somewhere safe for a while).

## 7. Backups

```sh
mkdir -p ~/backups
crontab -e
# add:
0 4 * * * $HOME/meetball/backup.sh >> $HOME/backups/backup.log 2>&1
```

Every night at 04:00 the backend stops for a few seconds, `~/backups` gets a
`server-data-<date>.tgz`, and only the newest 14 are kept. Test it once by
hand: `~/meetball/backup.sh`.

Those backups are on the same server. Copy one off now and then:

```sh
scp 'ubuntu@<public-ip>:backups/server-data-*.tgz' ~/meetball-backups/
```

Restore = step 5, "On the Oracle server", with a backup file instead of
`server-data.tgz` (run `docker compose down` first).

## 8. Updates

New backend versions (every merge to `master` builds `:latest`):

```sh
cd ~/meetball && docker compose pull && docker compose up -d
```

Automatic, every night after the backup (`crontab -e`):

```
30 4 * * * cd $HOME/meetball && docker compose pull -q && docker compose up -d >> $HOME/backups/update.log 2>&1
```

Pin a release instead of `latest` with `IMAGE_TAG=1.2.0` in `.env`.

## Troubleshooting

| Problem | Check |
|---|---|
| `hack.herohade.de` gives a Cloudflare error 1033/502 | `docker compose logs cloudflared`: token right? Only one connector? Public hostname service `http://meetball-server:8787`? |
| Backend restarts | `docker compose logs server`; a permissions error on `/data` means the `chown` in step 5 was skipped |
| Instance gone or stopped | Pay As You Go (step 1.3) prevents reclaiming; restart it under *Compute → Instances* |
| Disk full | `df -h`, `docker system prune`, older files in `~/backups` |
