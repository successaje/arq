#!/usr/bin/env bash
# Deploys the web app to Vercel (https://arq-witness.vercel.app) as a static site.
# Only the built files are uploaded: no source, no .env. Needs `vercel login`.
#   scripts/deploy-vercel.sh            production
#   VERCEL_SCOPE=my-team scripts/...    another Vercel team
set -euo pipefail
cd "$(dirname "$0")/.."

pnpm --filter web build                       # base "/" (ARQ_BASE_PATH is for GitHub Pages)
site="$(mktemp -d)"
trap 'rm -rf "$site"' EXIT
cp -R apps/web/dist/. "$site/"
cp apps/web/vercel.json "$site/vercel.json"   # SPA rewrites and cache headers
vercel deploy "$site" --prod --yes --project arq ${VERCEL_SCOPE:+--scope "$VERCEL_SCOPE"}
