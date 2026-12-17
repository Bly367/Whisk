#!/usr/bin/env bash
# Copy ggml-tiny.en.bin into the booted simulator app Documents directory.
set -euo pipefail

BUNDLE_ID="${IOS_BUNDLE_ID:-app.whisk.mobile}"
MODEL_SRC="${1:-${WHISPER_MODEL_PATH:-}}"

if [[ -z "${MODEL_SRC}" || ! -f "${MODEL_SRC}" ]]; then
  echo "Usage: $0 /path/to/ggml-tiny.en.bin" >&2
  exit 1
fi

# App data container exists only after at least one launch.
data_dir="$(xcrun simctl get_app_container booted "$BUNDLE_ID" data 2>/dev/null || true)"
if [[ -z "${data_dir}" ]]; then
  echo "App data container missing; launching once…" >&2
  xcrun simctl launch booted "$BUNDLE_ID" || true
  sleep 3
  data_dir="$(xcrun simctl get_app_container booted "$BUNDLE_ID" data)"
fi

docs="${data_dir}/Documents"
mkdir -p "$docs"
cp -f "$MODEL_SRC" "${docs}/ggml-tiny.en.bin"
echo "Injected model -> ${docs}/ggml-tiny.en.bin ($(wc -c < "${docs}/ggml-tiny.en.bin") bytes)"
