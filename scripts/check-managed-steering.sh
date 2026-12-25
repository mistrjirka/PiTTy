#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
pi_version="$(node -p "require('./vendor/managed-fork-manifest.json').pi.version")"
code_version="$(node -p "require('./vendor/managed-fork-manifest.json').codeTool.version")"
npm install --global --prefix "$tmp/pi" --ignore-scripts --no-audit --no-fund "@earendil-works/pi-coding-agent@$pi_version"
npm install --prefix "$tmp/code" --ignore-scripts --no-audit --no-fund "pi-code-tool@$code_version"
PITTY_UPSTREAM_PI_ROOT="$tmp/pi/lib/node_modules/@earendil-works/pi-coding-agent" \
PITTY_UPSTREAM_CODE_TOOL_ROOT="$tmp/code/node_modules/pi-code-tool" \
  node scripts/ensure-managed-pi.mjs --install-root "$tmp/runtime"
PITTY_TEST_MANAGED_RUNTIME="$tmp/runtime/fork-runtime/pi/dist/cli.js" \
  node_modules/.bin/bun test --conditions=browser test/managed-immediate-steering-rpc.test.ts test/managed-queue-rpc.test.ts test/managed-astra-model.test.ts test/managed-prompt-overhead-rpc.test.ts test/managed-go-quota-rpc.test.ts test/managed-code-checkpoints.test.ts test/managed-lazy-state.test.ts test/managed-opencode-catalog.test.ts test/managed-models-json-compaction-rpc.test.ts test/managed-cache-usage-rpc.test.ts

PITTY_TEST_MANAGED_RUNTIME="$tmp/runtime/fork-runtime/pi/dist/cli.js" \
PITTY_TEST_CODE_TOOL_EXTENSION="$tmp/runtime/fork-runtime/pi-code-tool/dist/pi/extension.js" \
  node_modules/.bin/bun test --conditions=browser test/real-code-tool-integration.test.ts -t "default real Python checkpoint"
