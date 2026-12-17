#!/usr/bin/env bash
# Boot a pinned iPhone simulator. Prints ONLY the UDID on stdout.
# bootstatus progress goes to stderr so GitHub Actions env capture stays valid.
set -euo pipefail

DEVICE_NAME="${IOS_SIM_DEVICE:-iPhone 16}"

pick_udid() {
  local name="$1"
  # Exact device name before the UDID parenthesis, so "iPhone 16" does not match "iPhone 16e".
  xcrun simctl list devices available |
    grep -E "^[[:space:]]*${name} \\(" |
    grep -Eo '[A-F0-9-]{36}' |
    head -1
}

udid="$(pick_udid "$DEVICE_NAME")"

if [[ -z "${udid}" ]]; then
  echo "No available simulator named '${DEVICE_NAME}'. Available:" >&2
  xcrun simctl list devices available >&2
  udid="$(
    xcrun simctl list devices available |
      grep -F 'iPhone' |
      grep -Eo '[A-F0-9-]{36}' |
      head -1
  )"
fi

if [[ -z "${udid}" ]]; then
  echo "No iPhone simulator available" >&2
  exit 1
fi

xcrun simctl boot "$udid" >&2 2>/dev/null || true
xcrun simctl bootstatus "$udid" -b >&2
printf '%s\n' "$udid"
