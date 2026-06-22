#!/usr/bin/env bash
# DocHelper — undeploy script for Ubuntu + PM2
#
# Stops the app, backs up visitor data, and optionally cleans build artifacts.
#
# Usage:
#   ./scripts/undeploy.sh           # stop app, backup data
#   ./scripts/undeploy.sh --clean   # also remove node_modules and .next build
#
# Optional env vars:
#   APP_DIR      path to the app        (default: current directory)
#   APP_NAME     PM2 process name       (default: dochelper)
#   DATA_BACKUP  visitor data backup    (default: ~/dochelper-data)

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
CLEAN=false

for arg in "$@"; do
  [[ "$arg" == "--clean" ]] && CLEAN=true
done

VISITORS_FILE="$APP_DIR/data/visitors.json"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_TIMESTAMPED="$DATA_BACKUP/visitors_${TIMESTAMP}.json"
BACKUP_LATEST="$DATA_BACKUP/visitors.json"

# ── Helpers ───────────────────────────────────────────────────────────────────
step()  { echo -e "\n${CYAN}${BOLD}── $1${NC}"; }
ok()    { echo -e "  ${GREEN}✓${NC}  $1"; }
warn()  { echo -e "  ${YELLOW}⚠${NC}  $1"; }
fail()  { echo -e "  ${RED}✗${NC}  $1"; exit 1; }
info()  { echo -e "     $1"; }

# ── Banner ────────────────────────────────────────────────────────────────────
echo -e "${BOLD}"
echo "  ╔══════════════════════════════════════╗"
echo "  ║   DocHelper — Undeploy               ║"
echo "  ╚══════════════════════════════════════╝"
echo -e "${NC}"
echo -e "  App dir  : ${BOLD}$APP_DIR${NC}"
echo -e "  PM2 name : ${BOLD}$APP_NAME${NC}"
echo -e "  Backup   : ${BOLD}$DATA_BACKUP${NC}"
[[ "$CLEAN" == "true" ]] && echo -e "  Mode     : ${YELLOW}${BOLD}--clean (removes node_modules + .next)${NC}"

# ═════════════════════════════════════════════════════════════════════════════
step "1/3  Backup visitor data"
# ═════════════════════════════════════════════════════════════════════════════
mkdir -p "$DATA_BACKUP"

if [ -f "$VISITORS_FILE" ]; then
  cp "$VISITORS_FILE" "$BACKUP_TIMESTAMPED"
  cp "$VISITORS_FILE" "$BACKUP_LATEST"
  ok "Saved timestamped backup: $BACKUP_TIMESTAMPED"
  ok "Updated latest backup   : $BACKUP_LATEST"

  # Show visitor count from the backup
  if command -v python3 &>/dev/null; then
    COUNT=$(python3 -c "import json,sys; d=json.load(open('$VISITORS_FILE')); print(d.get('count',0))" 2>/dev/null || echo "?")
    info "Visitor count preserved: $COUNT"
  fi
else
  warn "No visitors.json found — nothing to back up"
  info "Expected at: $VISITORS_FILE"
fi

# ═════════════════════════════════════════════════════════════════════════════
step "2/3  Stop PM2 process"
# ═════════════════════════════════════════════════════════════════════════════
if pm2 describe "$APP_NAME" &>/dev/null; then
  pm2 stop "$APP_NAME"
  ok "Stopped"
  pm2 delete "$APP_NAME"
  ok "Deleted from PM2 registry"
else
  warn "PM2 process '$APP_NAME' was not running"
fi

pm2 save --force
ok "PM2 process list saved"

# ═════════════════════════════════════════════════════════════════════════════
step "3/3  Cleanup"
# ═════════════════════════════════════════════════════════════════════════════
if [ "$CLEAN" == "true" ]; then
  if [ -d "$APP_DIR/node_modules" ]; then
    rm -rf "$APP_DIR/node_modules"
    ok "Removed node_modules"
  fi
  if [ -d "$APP_DIR/.next" ]; then
    rm -rf "$APP_DIR/.next"
    ok "Removed .next build"
  fi
  info "Re-run './scripts/deploy.sh --first-run' to redeploy from scratch"
else
  info "Build artifacts kept. Pass --clean to remove node_modules and .next"
fi

# ── Summary ───────────────────────────────────────────────────────────────────
echo ""
echo -e "${GREEN}${BOLD}  ╔══════════════════════════════════════╗"
echo -e "  ║   Undeploy complete ✓                ║"
echo -e "  ╚══════════════════════════════════════╝${NC}"
echo ""
if [ -f "$BACKUP_TIMESTAMPED" ]; then
  info "Visitor data preserved at:"
  info "  $BACKUP_TIMESTAMPED  ← timestamped"
  info "  $BACKUP_LATEST       ← latest (used by deploy.sh to restore)"
fi
echo ""
info "To redeploy: ./scripts/deploy.sh"
