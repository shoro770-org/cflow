#!/bin/sh
# Scan docs/ for likely sensitive content. Exits non-zero if any is found.
# Usage: scripts/check-docs-sensitive.sh [dir]   (default: docs, relative to repo root)

root=$(cd "$(dirname "$0")/.." && pwd)
dir=${1:-$root/docs}
found=0

# 9+ consecutive digits (possible account / ID / card numbers)
if grep -rnE --include='*' '[0-9]{9,}' "$dir" 2>/dev/null; then
  echo "^^ digit sequences of 9+ digits (possible account/ID/card numbers)" >&2
  found=1
fi

# secret-looking strings
if grep -rnEi '(password|passwd|token|secret)[[:space:]]*[=:][[:space:]]*[^[:space:]]|api[_-]?key' "$dir" 2>/dev/null; then
  echo "^^ possible secrets (password=, token=, api_key, secret=)" >&2
  found=1
fi

if [ "$found" -ne 0 ]; then
  exit 1
fi
echo ok
