#!/usr/bin/env bash
# Boot a pinned iPhone simulator. Prints ONLY the UDID on stdout.
# bootstatus progress goes to stderr so GitHub Actions env capture stays valid.
set -euo pipefail

DEVICE_NAME="${IOS_SIM_DEVICE:-iPhone 16}"

udid_from_line() {
  local line="$1"
  printf '%s\n' "$line" | grep -Eo '[A-F0-9-]{36}' | head -1 || true
}

# Exact device name before the UDID parenthesis, so "iPhone 16" does not match "iPhone 16e".
# grep/head pipelines must not trip `set -euo pipefail` when the name is absent
# or when head closes the pipe after the first match (SIGPIPE).
pick_udid() {
  local name="$1"
  local line
  line="$(
    xcrun simctl list devices available |
      grep -E "^[[:space:]]*${name} \\(" |
      head -1 || true
  )"
  if [[ -n "${line}" ]]; then
    udid_from_line "$line"
  fi
}

first_iphone_udid() {
  local line
  line="$(
    xcrun simctl list devices available |
      grep -E '^[[:space:]]*iPhone ' |
      head -1 || true
  )"
  if [[ -n "${line}" ]]; then
    udid_from_line "$line"
  fi
}

udid="$(pick_udid "$DEVICE_NAME")"
chosen="$DEVICE_NAME"

# macos-26 / Xcode 26.6 has iPhone 17 and iPhone 16e, not a device named iPhone 16.
if [[ -z "${udid}" && "$DEVICE_NAME" != "iPhone 17" ]]; then
  echo "No available simulator named '${DEVICE_NAME}'. Falling back to iPhone 17." >&2
  udid="$(pick_udid "iPhone 17")"
  chosen="iPhone 17"
fi

if [[ -z "${udid}" && "$DEVICE_NAME" != "iPhone 16e" ]]; then
  echo "No iPhone 17 simulator. Falling back to iPhone 16e." >&2
  udid="$(pick_udid "iPhone 16e")"
  chosen="iPhone 16e"
fi

if [[ -z "${udid}" ]]; then
  echo "No preferred iPhone simulator. Available:" >&2
  xcrun simctl list devices available >&2
  udid="$(first_iphone_udid)"
  chosen="first available iPhone"
fi

if [[ -z "${udid}" ]]; then
  echo "No iPhone simulator available" >&2
  exit 1
fi

echo "Booting ${chosen} (${udid})" >&2
xcrun simctl boot "$udid" >&2 || true
xcrun simctl bootstatus "$udid" -b >&2
printf '%s\n' "$udid"
