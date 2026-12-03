#!/usr/bin/env bash
set -euo pipefail

# Multi-project-safe VPS deployment / update script for SWMS (PM2)
# Usage: bash deploy/deploy.sh

echo "==> Checking .env file..."
if [ ! -f ".env" ]; then
  echo "ERROR: .env file not found! Copy .env.example to .env and fill production values first."
  exit 1
fi

# Read PORT from .env (fallback to 3050 to avoid conflicting with port 3000)
APP_PORT=$(grep -E '^PORT=' .env | tail -n1 | cut -d '=' -f2- | tr -d '"' | tr -d "'" | tr -d '\r' || true)
APP_PORT="${APP_PORT:-3050}"

echo "==> Target SWMS port: ${APP_PORT}"
echo "==> Ensuring logs directory exists..."
mkdir -p logs

echo "==> Installing dependencies..."
npm ci

echo "==> Running database schema push..."
npm run db:push

echo "==> Cleaning previous build and building Next.js (memory-capped for shared VPS)..."
rm -rf .next
NODE_OPTIONS="--max-old-space-size=1536" npm run build

echo "==> Starting / restarting ONLY the 'swms' PM2 process..."
if pm2 describe swms >/dev/null 2>&1; then
  pm2 restart ecosystem.config.js --only swms --update-env
else
  pm2 start ecosystem.config.js --only swms
fi

pm2 save

echo "==> Waiting for SWMS to boot and verifying http://127.0.0.1:${APP_PORT}/api/health ..."
sleep 3
curl -fsS "http://127.0.0.1:${APP_PORT}/api/health"
echo ""
echo "==> SWMS deployment complete on port ${APP_PORT}!"
