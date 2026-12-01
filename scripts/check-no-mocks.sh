#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
pattern='(mock|dummy|fake)[_-]?(products?|orders?|prices?|reviews?|coordinates?)|\b(price|compare_at_price|rating|score)\s*:\s*["\x27]?(KES|USD|EUR|GBP)?\s*\$?[0-9]+([.,][0-9]+)?'

if rg -n -i --pcre2 "$pattern" "$root/apps/storefront"; then
  echo "Hardcoded commerce fixtures or literal commerce values found in apps/storefront." >&2
  exit 1
else
  status=$?
  if [ "$status" -ne 1 ]; then
    exit "$status"
  fi
fi

echo "No obvious hardcoded commerce fixtures or literal commerce values found."
