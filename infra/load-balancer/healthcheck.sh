#!/usr/bin/env sh
set -eu

TARGET_URL="${1:-http://127.0.0.1:8080/api/health}"
curl -fsS --max-time 5 "$TARGET_URL" | grep -q '"status":"ok"'
echo "OK: $TARGET_URL"
