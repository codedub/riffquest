# Deployment: riffquest.craicfactory.com

RiffQuest runs on the craicfactory.com VPS (Hostinger KVM 2, Ubuntu 24.04, Docker) next to Craic Factory. It uses the same deployment pattern: code on GitHub, `git pull` and `docker compose up -d --build` on the server.

## How it fits on the server

```
Internet ──443──► caddy (craic-factory stack, owns ports 80/443, issues certificates)
                    ├── studio.craicfactory.com    ──► web:3000        (craic-factory default network)
                    └── riffquest.craicfactory.com ──► riffquest:3000  (shared "edge" network)

/opt/craic-factory   existing stack; caddy-sites/riffquest.caddy added on the server
/opt/riffquest       this repo; one container, no published ports, no database in Phase 1
```

RiffQuest publishes no ports. Craic Factory's Caddy reaches it by container name over a named Docker network, `edge`. Craic Factory needs a one-off change to support this (branch `caddy-extra-sites` in `codedub/craic-factory`):

- the Caddyfile imports `/etc/caddy/sites/*.caddy`; if there are no matching files the import does nothing
- the caddy service mounts `./caddy-sites` and joins the `edge` network
- the studio site block, app, worker, database and backups are unchanged

HTTPS is mandatory: browsers block the microphone on plain HTTP.

## One-off setup (about 20 minutes)

### 1. DNS

Hostinger hPanel → Domains → craicfactory.com → DNS → add an **A record**: name `riffquest`, value = VPS IP, TTL 300.

### 2. Update Craic Factory (after merging `caddy-extra-sites`)

```bash
ssh root@<VPS-IP>
cd /opt/craic-factory
git pull
docker compose up -d caddy        # recreates only Caddy; the studio is unavailable for a few seconds
docker network ls | grep edge     # the shared network now exists
```

### 3. Install RiffQuest

Create a GitHub fine-grained token with read-only access to `codedub/riffquest`, then:

```bash
cd /opt && git clone https://codedub:<token>@github.com/codedub/riffquest.git
cd riffquest
docker compose up -d --build      # first build about 3–5 minutes
docker compose ps                 # riffquest: running (healthy)
```

### 4. Add the site to Caddy, with a family password

```bash
cd /opt/craic-factory
cp /opt/riffquest/deploy/riffquest.caddy caddy-sites/riffquest.caddy
docker compose exec caddy caddy hash-password --plaintext 'choose-a-family-password'
nano caddy-sites/riffquest.caddy                                    # paste the hash in place of PASTE_HASH_HERE
docker compose exec caddy caddy validate --config /etc/caddy/Caddyfile
docker compose exec caddy caddy reload --config /etc/caddy/Caddyfile
```

`caddy reload` only applies a valid config. If the new config is invalid, the running config, including the studio, keeps working.

Phase 1 has no login, so the family password protects the whole site until Phase 2 adds accounts. Safari remembers it, including when RiffQuest is added to the home screen.

### 5. Verify

- `https://riffquest.craicfactory.com` asks for the family password, then loads with a padlock
- `https://riffquest.craicfactory.com/api/health` returns `{"status":"ok",...}`
- `https://studio.craicfactory.com` still works
- On the iPad: Tuner → Turn on the microphone → the permission prompt appears

## Updating

Push to `main` on GitHub, then on the server:

```bash
cd /opt/riffquest && sh scripts/deploy.sh
```

The script pulls, rebuilds, restarts and checks health. If the health check fails it prints the last 50 log lines and returns an error.

**Roll back:** `git log --oneline` → `git checkout <previous-commit>` → `docker compose up -d --build` → `git checkout main` once fixed.

## Logs and health

- `docker compose logs -f riffquest` (rotated at 10 MB × 3)
- The Docker health check calls `/api/health` every 30 seconds; `restart: unless-stopped` restarts a failed container
- Caddy logs: `cd /opt/craic-factory && docker compose logs caddy`

## Resources

The container is capped at 384 MB RAM and half a CPU, and in practice uses about 60–100 MB. All audio processing runs on the player's device, so RiffQuest adds almost no load alongside the Craic Factory worker.

## Backups

Phase 1 stores nothing on the server. Progress lives in the browser on each device, and clearing Safari website data on the iPad clears it. Phase 2 adds a dedicated `riffquest-db` PostgreSQL container on RiffQuest's own network, plus a nightly `pg_dump` service matching Craic Factory's `backup` service. Backups go to `/opt/riffquest/backups` and should be copied off the server on the same schedule as the studio backups.
