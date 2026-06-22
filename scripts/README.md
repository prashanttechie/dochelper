# Deployment Scripts

Scripts for deploying DocHelper on **Ubuntu Linux** with **PM2**.  
See `PRODUCTION_CHECKLIST.md` in the project root for the full step-by-step deployment guide.

---

## Prerequisites

- Ubuntu 20.04 LTS or newer
- Node.js 20+ (`node --version`)
- PM2 installed globally (`sudo npm install -g pm2`)
- Git repository cloned on the server
- System libraries for native modules:
  ```bash
  sudo apt-get install -y build-essential python3 \
    libcairo2-dev libpango1.0-dev libjpeg-dev libgif-dev librsvg2-dev pkg-config
  ```

---

## deploy.sh

Deploys or updates the app. Runs 10 numbered steps with colored output.

### Usage

```bash
# First-time setup on a fresh server
./scripts/deploy.sh --first-run

# All subsequent updates (pull latest code + rebuild + reload)
./scripts/deploy.sh
```

### What it does — step by step

| Step | Action |
|------|--------|
| 1 Prerequisites | Checks Node.js ≥ 20, PM2, git, system libraries (`libcairo2-dev`, `libpango1.0-dev`), and ≥ 2 GB free disk space. Fails with a fix hint if anything is missing. |
| 2 Env vars | Verifies `.env.local` exists. Warns (does not fail) if `RESEND_API_KEY` is missing or still a placeholder — email sending will return 503 in that case. |
| 3 Backup | Saves a timestamped copy of `data/visitors.json` **and** a `visitors.json` latest copy to `~/dochelper-data/` before touching anything. |
| 4 Pull code | `git pull --ff-only`. Skipped when `--first-run` is passed. |
| 5 Install | `npm ci` — clean, reproducible install. |
| 6 Native modules | Loads `canvas` and `sharp` with `node -e "require(...)"`. Fails with a fix command if either native module didn't compile. |
| 7 Build | `npm run build` |
| 8 Dirs & permissions | Creates `data/` and `logs/` if missing. Tests write access to `data/` — fails with a `chown` fix if the process user can't write. |
| 9 Restore | Copies the backup back to `data/visitors.json` so the visitor counter survives the deploy. |
| 10 PM2 | `pm2 reload` (zero-downtime) if the app is already running, or `pm2 start ecosystem.config.js` + `pm2 save` if starting fresh. Then health-polls `localhost:PORT` for up to 20 s and prints the result. On `--first-run`, prints a reminder to run `pm2 startup`. |

### Flags

| Flag | Effect |
|------|--------|
| `--first-run` | Skips `git pull` (you already have the code). Prints the `pm2 startup` reminder at the end. |

---

## undeploy.sh

Stops the app and backs up visitor data.

### Usage

```bash
# Stop the app (keeps node_modules and .next build)
./scripts/undeploy.sh

# Stop the app AND remove node_modules + .next (full teardown)
./scripts/undeploy.sh --clean
```

### What it does — step by step

| Step | Action |
|------|--------|
| 1 Backup | Saves `data/visitors.json` as both a timestamped file (`visitors_20260622_143000.json`) and as `visitors.json` (the file `deploy.sh` auto-restores from). Prints the preserved visitor count. |
| 2 Stop PM2 | `pm2 stop` + `pm2 delete` the named process. Warns (does not fail) if the process was not running. Runs `pm2 save --force` to update the saved process list. |
| 3 Cleanup | With `--clean`: removes `node_modules/` and `.next/`. Without the flag, build artifacts are left in place so a future `deploy.sh` can skip `npm ci` and rebuild from a warm state. |

### Flags

| Flag | Effect |
|------|--------|
| `--clean` | Also removes `node_modules/` and `.next/`. Use this for a full teardown before moving the app to a different directory or server. |

---

## Environment variable overrides

All three variables are optional — the defaults work for a standard setup.

| Variable | Default | Description |
|----------|---------|-------------|
| `APP_DIR` | current directory | Absolute path to the app on the server |
| `APP_NAME` | `dochelper` | PM2 process name — must match the `name` in `ecosystem.config.js` |
| `DATA_BACKUP` | `~/dochelper-data` | Directory where `visitors.json` backups are stored |
| `PORT` | `3000` | Port the app listens on — used for the health check after start |

Example with overrides:
```bash
APP_DIR=/var/www/dochelper APP_NAME=myapp ./scripts/deploy.sh
```

---

## Ports & reverse proxy (nginx)

The app binds to port **3000** by default. Put nginx in front to serve on 80/443.

```nginx
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;

    # Required for large PDF/image uploads (app allows up to 200 MB)
    client_max_body_size 250m;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;

        # Pass real client IP — used by /api/visitors for geo lookup
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

After adding HTTPS via Certbot, the `X-Forwarded-For` header also enables accurate country detection on the `/visitorinfo` analytics page.

---

## Quick reference

```bash
# First deploy on a new server
./scripts/deploy.sh --first-run

# Update to latest code
./scripts/deploy.sh

# Stop the app
./scripts/undeploy.sh

# Full teardown (wipe build artifacts)
./scripts/undeploy.sh --clean

# Check logs
pm2 logs dochelper

# Check status
pm2 status dochelper
```
