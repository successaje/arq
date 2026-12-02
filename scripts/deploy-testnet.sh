#!/usr/bin/env bash
# Deploy ArqRegistry to the QoreChain diana testnet, end to end.
#
#   pnpm deploy:testnet            deploy, record, open a scoped window, seed the demo witness
#   pnpm deploy:testnet --publish  also set the GitHub repository variables the Pages build reads
#
# Needs contracts/.env with QORE_MNEMONIC (a TESTNET-ONLY account holding test QOR)
# and PRIVATE_KEY for that same account (forge broadcasts with it).
set -euo pipefail
cd "$(dirname "$0")/.."

step() { printf '\n\033[1m→ %s\033[0m\n' "$*"; }

step "Account status"
pnpm -s arq status || true

step "Register the ML-DSA-87 key (no-op if already registered)"
(cd contracts && pnpm -s window register)

step "Open an unscoped EVM window for the deployment"
(cd contracts && pnpm -s window open)

step "Deploy ArqRegistry"
(cd contracts && forge script script/DeployArq.s.sol --rpc-url qorechain_testnet --broadcast --slow)

step "Record the deployment"
pnpm -s arq:record-deployment
REGISTRY=$(node -e 'console.log(require("./deployments/diana.json").ArqRegistry.address)')
BLOCK=$(node -e 'console.log(require("./deployments/diana.json").ArqRegistry.blockNumber)')

step "Open an EVM window scoped to the registry only"
ARQ_REGISTRY=$REGISTRY pnpm -s arq window

step "Witness the public demo email (northwind-labs.example)"
ARQ_REGISTRY=$REGISTRY pnpm -s arq witness apps/web/src/features/demo/northwind-offer.eml --demo \
  --key-file apps/web/src/features/demo/northwind-dkim.txt | tee deployments/demo-witness.json

if [[ "${1:-}" == "--publish" ]]; then
  step "Publish the registry to the Pages build"
  gh variable set ARQ_REGISTRY --body "$REGISTRY"
  gh variable set ARQ_REGISTRY_BLOCK --body "$BLOCK"
  gh workflow run pages.yml
fi

printf '\nArqRegistry %s (block %s)\n' "$REGISTRY" "$BLOCK"
