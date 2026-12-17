#!/usr/bin/env bash
# Boot a pinned iPhone simulator. Prints the UDID on stdout.
set -euo pipefail

DEVICE_NAME="${IOS_SIM_DEVICE:-iPhone 16}"

udid="$(
  xcrun simctl list devices available |
    grep -F "$DEVICE_NAME" |
    grep -Eo '[A-F0-9-]{36}' |
    head -1
)"

if [[ -z "${udid}" ]]; then
  echo "No available simulator named '${DEVICE_NAME}'. Available:" >&2
  xcrun simctl list devices available >&2
  # Fall back to any iPhone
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

xcrun simctl boot "$udid" 2>/dev/null || true
xcrun simctl bootstatus "$udid" -b
echo "$udid"
