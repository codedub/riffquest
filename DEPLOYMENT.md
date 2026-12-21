# Deployment: riffquest.craicfactory.com

RiffQuest runs on the craicfactory.com VPS (Hostinger KVM 2, Ubuntu 24.04, Docker) next to Craic Factory. It uses the same deployment pattern: code on GitHub, `git pull` and `docker compose up -d --build` on the server.

## How it fits on the server

```
Internet ──443──► caddy (craic-factory stack, owns ports 80/443, issues certificates)
                    ├── studio.craicfactory.com    ──► web:3000        (craic-factory default network)
                    └── riffquest.craicfactory.com ──► riffquest:3000  (shared "edge" network)

/opt/craic-factory   existing stack; caddy-sites/riffquest.caddy added on the server
/opt/riffquest       this repo: riffquest (app), riffquest-db (PostgreSQL), riffquest-backup (nightly dump)
                     no published ports; the database is only on RiffQuest's private network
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

## Upgrading to version 0.2 (server saving), once

Version 0.2 adds a PostgreSQL database for saved progress. On the server:

```bash
cd /opt/riffquest
git pull
cp .env.example .env && chmod 600 .env
sed -i "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$(openssl rand -hex 24)/" .env
sh scripts/deploy.sh
docker compose ps        # riffquest (healthy), riffquest-db (healthy), riffquest-backup (running)
```

`/api/health` now also reports `"database":"ok"`. Tables are created automatically on first start. Keep a copy of `.env` somewhere safe: the backups need the same password to restore into a new server.

Progress already on the iPad uploads automatically the next time RiffQuest is opened there. The cloud icon at the top of the dashboard turns green ("Saved to server").

## Updating

Push to `main` on GitHub, then on the server:

```bash
cd /opt/riffquest && sh scripts/deploy.sh
```

The script pulls, rebuilds, restarts and checks health. If the health check fails it prints the last 50 log lines and returns an error.

**Roll back:** `git log --oneline` → `git checkout <previous-commit>` → `docker compose up -d --build` → `git checkout main` once fixed.

## Family sign-in (replaces the password pop-up)

The browser's username and password pop-up (basic auth in Caddy) is asked for again and again on iPads and cannot be remembered by a home-screen app. Version 1.1 has its own sign-in page: one family passcode, typed once per device, remembered for a year in a secure cookie.

It is off until you set a passcode, so nothing changes on the server until you do these steps **in this order**:

1. Choose a passcode of at least 8 characters (three random words are easy for a child and hard to guess) and add it to `/opt/riffquest/.env`:
   ```
   FAMILY_PASSCODE=your-three-words
   ```
2. `cd /opt/riffquest && sh scripts/deploy.sh`
3. Open the site. After the old pop-up you should now also see the new "Family passcode" page. Sign in and check it works.
4. Only then remove the pop-up: edit `/opt/craic-factory/caddy-sites/riffquest.caddy`, delete the `basic_auth { ... }` block (three lines), and reload Caddy:
   ```
   cd /opt/craic-factory && docker compose exec caddy caddy reload --config /etc/caddy/Caddyfile
   ```

How it protects the site: every page and API call needs the cookie; wrong guesses are limited to 8 per device address per 15 minutes and 40 per hour overall; the cookie is HTTP-only, so page scripts cannot read it. To sign one device out use Dad Mode → Settings and data → Sign this device out. To sign every device out, change the passcode and redeploy. To go back to the pop-up, restore the `basic_auth` block first, then empty `FAMILY_PASSCODE`.

Do not remove the pop-up while `FAMILY_PASSCODE` is empty: the site would then be open to anyone with the address.

## Optional AI coach (off by default)

The coach costs money per tip on your Anthropic account, so it stays off unless you set it up. To turn it on, add these to `/opt/riffquest/.env`, then run `sh scripts/deploy.sh`:

```
COACH_ENABLED=true
ANTHROPIC_API_KEY=<your key>
COACH_DAILY_LIMIT=20
```

Then switch it on in Dad Mode → Insights. Only practice numbers are sent (level, minutes, accuracy by technique, next lesson title); no name, audio or messages. To turn it off again, set `COACH_ENABLED=false` or switch it off in Dad Mode.

## Logs and health

- `docker compose logs -f riffquest` (rotated at 10 MB × 3)
- The Docker health check calls `/api/health` every 30 seconds; `restart: unless-stopped` restarts a failed container
- Caddy logs: `cd /opt/craic-factory && docker compose logs caddy`

## Resources

The app container is capped at 384 MB RAM and half a CPU (typically 60–100 MB); the database at 256 MB. All audio processing runs on the player's device, so RiffQuest adds almost no load alongside the Craic Factory worker.

## Backups and restore

`riffquest-backup` writes `backups/riffquest-YYYYMMDD-HHMM.dump` every 24 hours and keeps 14 days. Copy `/opt/riffquest/backups` off the server on the same schedule as the studio backups.

Manual backup: `docker compose exec riffquest-db pg_dump -U riffquest -Fc riffquest > backups/manual.dump`

Restore:

```bash
cd /opt/riffquest
docker compose stop riffquest
docker compose exec -T riffquest-db pg_restore -U riffquest -d riffquest --clean < backups/riffquest-YYYYMMDD-HHMM.dump
docker compose start riffquest
```

Every device also keeps its own copy of the player's progress, and re-uploads it if the server copy is missing or older, so a restore never loses practice done on the iPad since the backup.
