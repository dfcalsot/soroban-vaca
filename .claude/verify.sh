#!/usr/bin/env bash
# Corrido automaticamente por el hook de Stop. Solo verifica lo que no
# necesita red (contrato y frontend compilando) -- el ciclo real contra
# Testnet se corre a mano con `npm run verify:e2e` (necesita una cuenta con
# USDC de Testnet, ver README).
set -euo pipefail

cd "$(dirname "$0")/.."

echo "== contrato: cargo test =="
(cd contracts/vaca && cargo test)

echo "== frontend: build =="
(cd frontend && npm run build)

echo "== frontend: vitest =="
(cd frontend && npm test)
