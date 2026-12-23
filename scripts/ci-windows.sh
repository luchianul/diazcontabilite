#!/usr/bin/env bash
# Builds the Windows installer, the portable exe and the update files (latest.yml)
# in GitHub Actions. Everything for the release ends up in dist/release.
set -uo pipefail
LOG=/tmp/ci-step.log
step() {
  local name="$1"; shift
  echo "== $name"
  if ! "$@" > "$LOG" 2>&1; then
    cat "$LOG"
    local msg
    msg=$(grep -E "error|Error|ERROR|FAILED|⨯" "$LOG" | head -15 | tr '\n' ' ' | cut -c1-1500)
    [ -z "$msg" ] && msg=$(tail -15 "$LOG" | tr '\n' ' ' | cut -c1-1500)
    echo "::error title=$name::$msg"
    exit 1
  fi
  tail -3 "$LOG"
}
export CSC_IDENTITY_AUTO_DISCOVERY=false
step "npm ci" npm ci
step "Tests" npm test
step "Build Windows app" npm run build:win
mkdir -p dist/release
cp dist/*.exe dist/release/
cp dist/latest.yml dist/release/ 2>/dev/null || echo "::warning title=Updates::latest.yml was not produced"
cp dist/*.exe.blockmap dist/release/ 2>/dev/null || true
ls -la dist/release
