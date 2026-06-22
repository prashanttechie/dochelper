#!/usr/bin/env bash
# DocHelper — deploy script for Ubuntu + PM2
#
# Usage:
#   ./scripts/deploy.sh              # update an already-running deployment
#   ./scripts/deploy.sh --first-run  # initial setup on a fresh server
#
# Optional env vars (all have defaults):
#   APP_DIR      path to the app        (default: current directory)
#   APP_NAME     PM2 process name       (default: dochelper)
#   DATA_BACKUP  visitor data backup    (default: ~/dochelper-data)
#   PORT         port the app runs on   (default: 3000)

set -euo pipefail

# ── Colors ────────────────────────────────────────────────────────────────────
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
BOLD='\033[1m'
NC='\033[0m'

# ── Config ────────────────────────────────────────────────────────────────────
APP_DIR="${APP_DIR:-$(pwd)}"
APP_NAME="${APP_NAME:-dochelper}"
DATA_BACKUP="${DATA_BACKUP:-$HOME/dochelper-data}"
PORT="${PORT:-3000}"
FIRST_RUN=false

for arg in "$@"; do
  [[ "$arg" == "--first-run" ]] && FIRST_RUN=true
done

VISITORS_FILE="$APP_DIR/data/visitors.json"
BACKUP_FILE="$DATA_BACKUP/visitors.json"

# ── Helpers ───────────────────────────────────────────────────────────────────
step()  { echo -e "\n${CYAN}${BOLD}── $1${NC}"; }
ok()    { echo -e "  ${GREEN}✓${NC}  $1"; }
warn()  { echo -e "  ${YELLOW}⚠${NC}  $1"; }
fail()  { echo -e "  ${RED}✗${NC}  $1"; exit 1; }
info()  { echo -e "     $1"; }

# ── Banner ────────────────────────────────────────────────────────────────────
echo -e "${BOLD}"
echo "  ╔══════════════════════════════════════╗"
echo "  ║   DocHelper — Deploy                 ║"
echo "  ╚══════════════════════════════════════╝"
echo -e "${NC}"
echo -e "  App dir  : ${BOLD}$APP_DIR${NC}"
echo -e "  PM2 name : ${BOLD}$APP_NAME${NC}"
echo -e "  Backup   : ${BOLD}$DATA_BACKUP${NC}"
echo -e "  Port     : ${BOLD}$PORT${NC}"
[[ "$FIRST_RUN" == "true" ]] && echo -e "  Mode     : ${YELLOW}${BOLD}FIRST RUN${NC}"

# ═════════════════════════════════════════════════════════════════════════════
step "1/10  Prerequisites"
# ═════════════════════════════════════════════════════════════════════════════

# Node.js ≥ 20
if ! command -v node &>/dev/null; then
  fail "Node.js not found. Install it first (see PRODUCTION_CHECKLIST.md §1)"
fi
NODE_MAJOR=$(node -e "process.stdout.write(process.versions.node.split('.')[0])")
if (( NODE_MAJOR < 20 )); then
  fail "Node.js 20+ required, found $(node --version). See PRODUCTION_CHECKLIST.md §1"
fi
ok "Node.js $(node --version)"

# PM2
if ! command -v pm2 &>/dev/null; then
  fail "PM2 not found. Run: sudo npm install -g pm2"
fi
ok "PM2 $(pm2 --version 2>/dev/null | head -1)"

# Git
if ! command -v git &>/dev/null; then
  fail "Git not found. Run: sudo apt-get install -y git"
fi
ok "Git $(git --version | awk '{print $3}')"

# System libraries required by canvas / sharp (checklist §1 + §4e)
MISSING_LIBS=()
for lib in cairo pango; do
  if ! pkg-config --exists "$lib" 2>/dev/null; then
    MISSING_LIBS+=("$lib")
  fi
done
if (( ${#MISSING_LIBS[@]} > 0 )); then
  fail "Missing system libraries: ${MISSING_LIBS[*]}.
       Run: sudo apt-get install -y build-essential libcairo2-dev libpango1.0-dev libjpeg-dev libgif-dev librsvg2-dev pkg-config
       See PRODUCTION_CHECKLIST.md §1"
fi
ok "System libraries (cairo $(pkg-config --modversion cairo), pango $(pkg-config --modversion pango))"

# Disk space — need at least 2 GB free for npm ci + build + tmp processing
AVAIL_GB=$(df -BG "$APP_DIR" | awk 'NR==2 {gsub("G",""); print $4}')
if (( AVAIL_GB < 2 )); then
  fail "Only ${AVAIL_GB}GB free on the app partition. Need at least 2GB. Free up space first."
fi
ok "Disk space: ${AVAIL_GB}GB available"

# ═════════════════════════════════════════════════════════════════════════════
step "2/10  Environment variables  (checklist §3 + §4a)"
# ═════════════════════════════════════════════════════════════════════════════
cd "$APP_DIR"

ENV_FILE="$APP_DIR/.env.local"
if [ ! -f "$ENV_FILE" ]; then
  fail ".env.local not found at $ENV_FILE
       Create it with:
         RESEND_API_KEY=re_xxxxxxxxxxxx
         EMAIL_FROM=DocHelper <noreply@yourdomain.com>
       See PRODUCTION_CHECKLIST.md §3"
fi
ok ".env.local exists"

# Check RESEND_API_KEY
RESEND_KEY=$(grep -E "^RESEND_API_KEY=" "$ENV_FILE" | cut -d'=' -f2- || true)
if [ -z "$RESEND_KEY" ] || [[ "$RESEND_KEY" == *"your_api_key"* ]] || [[ "$RESEND_KEY" == "re_your_api_key_here" ]]; then
  warn "RESEND_API_KEY is missing or still a placeholder — 'Send by Email' will return 503 in production"
  info "Get a free key at resend.com and add it to .env.local"
else
  ok "RESEND_API_KEY is set"
fi

# Check EMAIL_FROM
EMAIL_FROM_VAL=$(grep -E "^EMAIL_FROM=" "$ENV_FILE" | cut -d'=' -f2- || true)
if [ -z "$EMAIL_FROM_VAL" ]; then
  warn "EMAIL_FROM is not set — email sender will default to onboarding@resend.dev (dev only)"
else
  ok "EMAIL_FROM = $EMAIL_FROM_VAL"
fi

# ═════════════════════════════════════════════════════════════════════════════
step "3/10  Backup visitor data  (checklist §10)"
# ═════════════════════════════════════════════════════════════════════════════
mkdir -p "$DATA_BACKUP"
if [ -f "$VISITORS_FILE" ]; then
  TIMESTAMP=$(date +%Y%m%d_%H%M%S)
  cp "$VISITORS_FILE" "$DATA_BACKUP/visitors_${TIMESTAMP}.json"
  cp "$VISITORS_FILE" "$BACKUP_FILE"
  ok "Backed up to $BACKUP_FILE"
else
  info "No visitors.json yet — will be created on first visit"
fi

# ═════════════════════════════════════════════════════════════════════════════
step "4/10  Pull latest code"
# ═════════════════════════════════════════════════════════════════════════════
if [ "$FIRST_RUN" == "true" ]; then
  info "First-run mode — skipping git pull (already in the app directory)"
else
  BRANCH=$(git rev-parse --abbrev-ref HEAD)
  info "Branch: $BRANCH"
  git pull --ff-only || fail "git pull failed. Resolve conflicts manually then re-run deploy."
  ok "Code up to date ($(git rev-parse --short HEAD))"
fi

# ═════════════════════════════════════════════════════════════════════════════
step "5/10  Install dependencies"
# ═════════════════════════════════════════════════════════════════════════════
npm ci
ok "Dependencies installed"

# ═════════════════════════════════════════════════════════════════════════════
step "6/10  Verify native modules  (checklist §4e)"
# ═════════════════════════════════════════════════════════════════════════════
if node -e "require('canvas')" 2>/dev/null; then
  ok "canvas native module OK"
else
  fail "canvas failed to load after npm ci.
       This usually means system libraries are missing or incompatible.
       Run: sudo apt-get install -y libcairo2-dev libpango1.0-dev libjpeg-dev libgif-dev librsvg2-dev
       Then re-run this script."
fi

if node -e "require('sharp')" 2>/dev/null; then
  ok "sharp native module OK"
else
  fail "sharp failed to load after npm ci.
       Try: npm rebuild sharp
       Or check: https://sharp.pixelplumbing.com/install"
fi

# ═════════════════════════════════════════════════════════════════════════════
step "7/10  Build"
# ═════════════════════════════════════════════════════════════════════════════
npm run build
ok "Build complete"

# ═════════════════════════════════════════════════════════════════════════════
step "8/10  Directories & permissions  (checklist §2 + §9)"
# ═════════════════════════════════════════════════════════════════════════════
mkdir -p "$APP_DIR/data"
mkdir -p "$APP_DIR/logs"
ok "data/ and logs/ directories exist"

# Write-access test for data/
TEST_FILE="$APP_DIR/data/.write_test_$$"
if touch "$TEST_FILE" 2>/dev/null; then
  rm -f "$TEST_FILE"
  ok "data/ is writable"
else
  fail "Cannot write to $APP_DIR/data/
       Fix with: sudo chown -R $USER:$USER $APP_DIR/data"
fi

# ═════════════════════════════════════════════════════════════════════════════
step "9/10  Restore visitor data"
# ═════════════════════════════════════════════════════════════════════════════
if [ -f "$BACKUP_FILE" ]; then
  cp "$BACKUP_FILE" "$VISITORS_FILE"
  ok "visitors.json restored"
else
  info "No backup to restore — starting with an empty visitor counter"
fi

# ═════════════════════════════════════════════════════════════════════════════
step "10/10  Start / reload PM2  (checklist §5)"
# ═════════════════════════════════════════════════════════════════════════════
if ! [ -f "$APP_DIR/ecosystem.config.js" ]; then
  fail "ecosystem.config.js not found in $APP_DIR"
fi

if pm2 describe "$APP_NAME" &>/dev/null; then
  pm2 reload "$APP_NAME" --update-env
  ok "PM2 process reloaded (zero-downtime)"
else
  pm2 start "$APP_DIR/ecosystem.config.js"
  pm2 save
  ok "PM2 process started and saved"

  if [ "$FIRST_RUN" == "true" ]; then
    echo ""
    warn "First-run reminder: run the following to enable PM2 on system boot:"
    info "  pm2 startup"
    info "  (run the command that pm2 prints, then run: pm2 save)"
    info "  See PRODUCTION_CHECKLIST.md §5"
  fi
fi

# ── Health check ──────────────────────────────────────────────────────────────
info "Waiting for app to respond on port $PORT..."
HEALTH_OK=false
for i in {1..10}; do
  if curl -sf "http://localhost:$PORT" -o /dev/null 2>/dev/null; then
    HEALTH_OK=true
    break
  fi
  sleep 2
done

if [ "$HEALTH_OK" == "true" ]; then
  ok "App responding on http://localhost:$PORT"
else
  warn "App did not respond on port $PORT within 20s — check logs:"
  info "  pm2 logs $APP_NAME --lines 30"
fi

# ── Summary ───────────────────────────────────────────────────────────────────
echo ""
echo -e "${GREEN}${BOLD}  ╔══════════════════════════════════════╗"
echo -e "  ║   Deploy complete ✓                  ║"
echo -e "  ╚══════════════════════════════════════╝${NC}"
echo ""
pm2 status "$APP_NAME"
echo ""
info "View logs : pm2 logs $APP_NAME"
info "Analytics : https://yourdomain.com/visitorinfo"
