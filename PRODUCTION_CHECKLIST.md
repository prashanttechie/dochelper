# DocHelper — Production Deployment Checklist

Use this checklist for a **first-time deployment** to a Linux server.  
For subsequent updates, jump straight to [Ongoing Deployments](#11-ongoing-deployments).

---

## 1. Server Prerequisites

- [ ] Ubuntu 20.04 LTS or newer (or equivalent Debian-based distro)
- [ ] Node.js 20+ installed
  ```bash
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs
  node --version   # must be v20.x or higher
  ```
- [ ] PM2 installed globally
  ```bash
  sudo npm install -g pm2
  pm2 --version
  ```
- [ ] Git installed
  ```bash
  git --version
  ```
- [ ] System libraries for native modules (`sharp`, `canvas`, `pdfjs-dist`)
  ```bash
  sudo apt-get install -y \
    build-essential \
    python3 \
    libcairo2-dev \
    libpango1.0-dev \
    libjpeg-dev \
    libgif-dev \
    librsvg2-dev \
    pkg-config
  ```

---

## 2. Clone & Initial Build

- [ ] Choose an app directory and clone the repository
  ```bash
  sudo mkdir -p /opt/dochelper
  sudo chown $USER:$USER /opt/dochelper
  git clone <your-repo-url> /opt/dochelper
  cd /opt/dochelper
  ```
- [ ] Install dependencies (clean install)
  ```bash
  npm ci
  ```
- [ ] Build the app (this also verifies native modules compiled correctly)
  ```bash
  npm run build
  # Expected: "✓ Compiled successfully"
  ```
- [ ] Create the `data/` directory for visitor tracking
  ```bash
  mkdir -p /opt/dochelper/data
  ```
- [ ] Create the `logs/` directory for PM2 logs
  ```bash
  mkdir -p /opt/dochelper/logs
  ```

---

## 3. Environment Variables

- [ ] Create `.env.local` in the app root
  ```bash
  nano /opt/dochelper/.env.local
  ```
- [ ] Add the following, replacing placeholder values:
  ```
  RESEND_API_KEY=re_xxxxxxxxxxxxxxxxxxxx
  EMAIL_FROM=DocHelper <noreply@yourdomain.com>
  ```
- [ ] Confirm `.env.local` is **not** committed (it is already in `.gitignore`)
  ```bash
  git status   # .env.local must not appear here
  ```

---

## 4. Feature Configuration

Each feature has specific requirements. This section tells you **what to set up, where, and what silently breaks if you skip it.**

---

### 4a. Send by Email (Resend)

> **What breaks without it:** The "Send by Email" button POSTs to `/api/share/email`. If `RESEND_API_KEY` is missing or empty, the server returns HTTP 503. If the sender domain is unverified, Resend rejects the send with a 403 and the user sees "Failed to send email".

**Step 1 — Create a Resend account**
- [ ] Sign up at [resend.com](https://resend.com) — free, no credit card required
- [ ] Free tier: **3 000 emails/month**, max **25 MB attachment** per email

**Step 2 — Get an API key**
- [ ] Resend dashboard → **API Keys** → **Create API Key**
- [ ] Give it a name (e.g. `dochelper-prod`), select **"Sending access"**
- [ ] Copy the key (shown only once) → paste into `.env.local`:
  ```
  RESEND_API_KEY=re_xxxxxxxxxxxxxxxxxxxx
  ```

**Step 3 — Configure the sender domain (required for production)**

During development you can skip this and use Resend's sandbox sender:
```
EMAIL_FROM=DocHelper <onboarding@resend.dev>
```
For production (emails from your own domain):
- [ ] Resend dashboard → **Domains** → **Add Domain** → enter `yourdomain.com`
- [ ] Resend shows **3 DNS records** to add — add all 3 in your DNS provider:

  | Type | Name | Value |
  |------|------|-------|
  | TXT | `@` or `yourdomain.com` | `v=spf1 include:amazonses.com ~all` *(exact value shown in Resend)* |
  | CNAME | `resend._domainkey` | *(value shown in Resend)* |
  | CNAME | `resend2._domainkey` | *(value shown in Resend)* |

- [ ] Click **Verify** in the Resend dashboard — wait for ✓ **Verified** status (can take up to 15 min)
- [ ] Update `.env.local` to use your verified domain:
  ```
  EMAIL_FROM=DocHelper <noreply@yourdomain.com>
  ```

**Step 4 — Test**
- [ ] Process any file → click "Send by Email" → enter your own email address → click Send
- [ ] Confirm the email arrives (check spam folder too)
- [ ] If it lands in spam, add a DMARC record: `TXT _dmarc.yourdomain.com → v=DMARC1; p=none`

---

### 4b. Share via WhatsApp (Web Share API)

> **What breaks without it:** The "Share" button calls `navigator.share({ files: [...] })`. This is a **browser feature** — no server configuration is needed. However, it has two hard requirements that must be met or the button silently falls back to a tooltip.

- [ ] **HTTPS is mandatory.** The Web Share API is disabled on plain `http://`. Complete Section 6 (TLS) before testing this. *(On HTTP the button shows "Available on mobile browsers" — it never throws an error to the user.)*
- [ ] **Mobile browser required.** The native share sheet (which includes WhatsApp) only appears on mobile — Android Chrome and iOS Safari. On desktop the button is intentionally hidden by the app.
- [ ] No API keys, no env vars, no DNS records needed. Once HTTPS is live, it works automatically.
- [ ] **Test:** Open `https://yourdomain.com/image/resize` on a real phone → resize an image → tap **Share** → confirm WhatsApp (and other apps) appear in the native share sheet.

> **Note on file types:** WhatsApp accepts images (JPEG, PNG) and documents (PDF, ZIP) via the share sheet. AVIF and TIFF may be rejected by some WhatsApp versions — the native OS shows the error, not the app.

---

### 4c. Camera Capture (Take Photo button)

> **What breaks without it:** The "Take Photo" button uses `<input capture="environment">`, which requires a **secure context** (HTTPS or localhost). On plain HTTP in production the button is rendered but clicking it opens the regular file picker instead of the camera.

- [ ] **HTTPS is mandatory.** Complete Section 6 (TLS) first.
- [ ] The button is automatically shown only on mobile devices (detected client-side via `navigator.maxTouchPoints > 0`). No server config or env vars needed.
- [ ] Available on these tools only: **Image Resize**, **Image Compress**, **Images to PDF** (the tools that accept images as input).
- [ ] **Test:** Open `https://yourdomain.com/image/resize` on a real phone → confirm the **Take Photo** button appears below the dropzone → tap it → confirm the native camera app opens.

---

### 4d. Visitor Geolocation (ip-api.com)

> **What breaks without it:** Each new visitor triggers a call from the server to `http://ip-api.com/json/{ip}` for country/city lookup. If the server cannot reach this URL, the call times out after 2 s and the visitor is saved with `country: "Unknown"` — the visit **is still counted**, only the location is missing.

- [ ] **Outbound HTTP (port 80) must be open** on the server. Verify:
  ```bash
  curl -s "http://ip-api.com/json/8.8.8.8?fields=country,countryCode,city"
  # Expected: {"country":"United States","countryCode":"US","city":"Mountain View"}
  ```
- [ ] No API key required for the **free tier** (up to **45 new unique visitors/minute**).
- [ ] For higher traffic, upgrade at [ip-api.com](https://ip-api.com) or switch to a local GeoIP database (one-file swap in `src/app/api/visitors/route.ts`).
- [ ] Visitors from `localhost` and private IPs (`10.x`, `192.168.x`) are automatically recorded as `country: "Local"` — no config needed.
- [ ] **Where results appear:** `/visitorinfo` page — country column and countries breakdown table.

---

### 4e. Image & PDF Processing (sharp, canvas, pdfjs-dist)

> **What breaks without it:** Image resize/compress uses `sharp`. PDF → images uses `canvas` + `pdfjs-dist`. These are native (compiled) Node.js modules. If the required system libraries are missing, `npm ci` fails to build them and all image/PDF routes return HTTP 500.

- [ ] System libraries were installed in Section 1. Confirm they are present:
  ```bash
  pkg-config --modversion cairo pango
  # Expected: two version numbers, e.g. "1.16.0" and "1.48.10"
  ```
- [ ] After `npm ci`, verify native modules loaded correctly:
  ```bash
  cd /opt/dochelper
  node -e "require('canvas'); console.log('canvas OK')"
  node -e "require('sharp'); console.log('sharp OK')"
  # Both lines must print OK — any error means a missing system library
  ```
- [ ] No env vars needed. Processing is entirely server-side.
- [ ] **Disk space:** File processing uses the OS temp directory (`/tmp`). Ensure at least **10 GB free** on the partition hosting `/tmp`:
  ```bash
  df -h /tmp
  ```

---

## 5. PM2 Setup

- [ ] Start the app using the included PM2 config
  ```bash
  cd /opt/dochelper
  pm2 start ecosystem.config.js
  ```
- [ ] Verify it is running
  ```bash
  pm2 status dochelper
  # Should show "online"
  ```
- [ ] Save the process list so PM2 restores it after a reboot
  ```bash
  pm2 save
  ```
- [ ] Enable PM2 to start on system boot
  ```bash
  pm2 startup
  # PM2 will print a sudo command — run it exactly as printed, e.g.:
  # sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u ubuntu --hp /home/ubuntu
  ```

---

## 6. Reverse Proxy (nginx)

- [ ] Install nginx
  ```bash
  sudo apt-get install -y nginx
  ```
- [ ] Create a virtual host config
  ```bash
  sudo nano /etc/nginx/sites-available/dochelper
  ```
  Paste:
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

          # Pass real client IP for visitor tracking
          proxy_set_header X-Forwarded-For $remote_addr;
          proxy_set_header X-Real-IP $remote_addr;
      }
  }
  ```
- [ ] Enable the site and reload nginx
  ```bash
  sudo ln -s /etc/nginx/sites-available/dochelper /etc/nginx/sites-enabled/
  sudo nginx -t          # must say "syntax is ok"
  sudo systemctl reload nginx
  ```
- [ ] Confirm the app is reachable on port 80: `curl -I http://yourdomain.com`

---

## 7. HTTPS / TLS

> **Required for:** WhatsApp sharing, Camera capture, and general security. Without HTTPS both those features silently degrade.

- [ ] Point your domain's DNS A record to the server's public IP (allow up to 24h for propagation)
- [ ] Install Certbot
  ```bash
  sudo apt-get install -y certbot python3-certbot-nginx
  ```
- [ ] Obtain and install a certificate
  ```bash
  sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
  ```
  Certbot will automatically update the nginx config to redirect HTTP → HTTPS.
- [ ] Test automatic renewal
  ```bash
  sudo certbot renew --dry-run
  # Must complete without errors
  ```
- [ ] Confirm the site loads at `https://yourdomain.com` with a valid certificate

---

## 8. Firewall

- [ ] Allow HTTP and HTTPS traffic
  ```bash
  sudo ufw allow 'Nginx Full'   # opens 80 + 443
  sudo ufw allow OpenSSH        # keep SSH accessible
  ```
- [ ] Block direct external access to the Node.js port (it should only be reachable via nginx)
  ```bash
  sudo ufw deny 3000
  ```
- [ ] Enable the firewall (if not already active)
  ```bash
  sudo ufw enable
  sudo ufw status
  ```

---

## 9. Data Directory Permissions

- [ ] Confirm the process user (the user PM2 runs as) can write to `data/`
  ```bash
  ls -la /opt/dochelper/data
  # The owner should match the user running PM2
  ```
- [ ] If not, fix permissions
  ```bash
  sudo chown -R $USER:$USER /opt/dochelper/data
  ```
- [ ] Write a quick test to verify
  ```bash
  echo '{"test":1}' > /opt/dochelper/data/test.json && rm /opt/dochelper/data/test.json
  echo "✓ Write access OK"
  ```

---

## 10. Smoke Test

After the app is live, manually test each feature:

- [ ] **Homepage** loads at `https://yourdomain.com` — visitor count appears after a second
- [ ] **Analytics** at `https://yourdomain.com/visitorinfo` — shows your visit recorded with country/browser/device
- [ ] **`data/visitors.json`** on the server has been created and contains your visit
  ```bash
  cat /opt/dochelper/data/visitors.json | python3 -m json.tool | head -20
  ```
- [ ] **Image Resize** — upload a JPEG, resize it, download result *(tests sharp)*
- [ ] **Image Compress** — upload a PNG, compress to 200 KB, verify size *(tests sharp)*
- [ ] **PDF Merge** — upload 2 PDFs, merge, download result *(tests pdf-lib)*
- [ ] **PDF Split** — upload a multi-page PDF, split by range *(tests pdf-lib)*
- [ ] **Images to PDF** — upload 2 images, convert to PDF *(tests pdf-lib + sharp)*
- [ ] **PDF to Images** — upload a PDF, convert pages to ZIP *(tests canvas + pdfjs-dist)*
- [ ] **Edit PDF** — add a watermark, apply, download *(tests pdf-lib)*
- [ ] **Email send** — process any file → "Send by Email" → enter your own address → confirm delivery in inbox *(tests RESEND_API_KEY + domain verification)*
- [ ] **WhatsApp share** (mobile, HTTPS) — process a file on a real phone → tap **Share** → confirm WhatsApp appears in the native share sheet
- [ ] **Camera capture** (mobile, HTTPS) — open `/image/resize` on a phone → confirm **Take Photo** button appears → tap it → confirm camera opens

---

## 11. Ongoing Deployments

For every future code update, run from the app directory on the server:

```bash
cd /opt/dochelper
./scripts/deploy.sh
```

This automatically:
1. Backs up `data/visitors.json` to `~/dochelper-data/`
2. Pulls the latest code
3. Reinstalls dependencies and rebuilds
4. Restores `visitors.json` (counter survives the deploy)
5. Reloads PM2 with zero downtime

- [ ] After each deploy, spot-check one tool to confirm the app is healthy
- [ ] Check PM2 status: `pm2 status dochelper`

---

## 12. Log Management

- [ ] Check app logs any time with
  ```bash
  pm2 logs dochelper --lines 50
  ```
- [ ] Install `pm2-logrotate` to prevent log files from growing unbounded
  ```bash
  pm2 install pm2-logrotate
  pm2 set pm2-logrotate:max_size 10M
  pm2 set pm2-logrotate:retain 7
  pm2 set pm2-logrotate:compress true
  ```
- [ ] Log files are stored at:
  - `logs/pm2-out.log` — stdout (normal output)
  - `logs/pm2-error.log` — stderr (errors)

---

## 13. Security Notes

- [ ] **`.env.local` is never committed** — it is in `.gitignore`. Double-check with `git status` before any push.
- [ ] **`/visitorinfo` is publicly accessible** — no authentication is built in. If you want to restrict it, add HTTP basic auth in the nginx config:
  ```nginx
  location /visitorinfo {
      auth_basic "Analytics";
      auth_basic_user_file /etc/nginx/.htpasswd;
      proxy_pass http://localhost:3000;
      proxy_set_header Host $host;
  }
  ```
  Create the password file: `sudo htpasswd -c /etc/nginx/.htpasswd admin`
- [ ] **Large file uploads** — the app accepts up to 200 MB files. Ensure your server has enough disk space for temp files during processing (recommend ≥ 10 GB free).
- [ ] **Rate limiting** (optional) — `ip-api.com` is called for each new visitor (max 45 req/min free tier). For high-traffic sites, consider adding rate limiting in nginx or switching to a local GeoIP database.
- [ ] **Keep Node.js and PM2 updated** — check for security updates periodically:
  ```bash
  node --version
  npm outdated -g pm2
  ```
