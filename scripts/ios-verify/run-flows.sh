#!/usr/bin/env bash
# Run each Maestro flow, time it, collect screenshots + pass/fail.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="${IOS_VERIFY_OUT:-${ROOT}/artifacts/ios-sim-verify}"
FLOWS_DIR="${ROOT}/.maestro"
mkdir -p "$OUT/screenshots" "$OUT/logs" "$OUT/flows"

SUMMARY="${OUT}/summary.jsonl"
: >"$SUMMARY"

FLOWS=(
  home
  recipes
  add
  plan
  shop
  import-url
  import-share
  import-manual
  whisper
)

overall=0
for name in "${FLOWS[@]}"; do
  flow="${FLOWS_DIR}/${name}.yaml"
  flow_log="${OUT}/flows/${name}.log"
  echo "::group::Maestro flow ${name}"
  # home.yaml clearState wipes Documents, including the model copied at boot.
  if [[ "$name" == "whisper" ]]; then
    "${ROOT}/scripts/ios-verify/inject-whisper-model.sh" \
      "${WHISPER_MODEL_CACHE:-$ROOT/.cache/whisper-models}/ggml-tiny.en.bin"
  fi
  start=$(date +%s)
  set +e
  (
    cd "$OUT/screenshots"
    maestro test \
      --format junit \
      --output "${OUT}/flows/${name}.xml" \
      --debug-output "${OUT}/flows/${name}-debug" \
      "$flow"
  ) >"$flow_log" 2>&1
  code=$?
  set -e
  end=$(date +%s)
  elapsed=$((end - start))

  # Maestro writes screenshots next to the flow or in ~/.maestro; copy any PNGs we can find.
  find "${OUT}/flows/${name}-debug" -name '*.png' -exec cp -f {} "$OUT/screenshots/" \; 2>/dev/null || true
  find "$HOME/.maestro" -name "*${name}*.png" -exec cp -f {} "$OUT/screenshots/" \; 2>/dev/null || true
  # Also pick up takeScreenshot outputs from cwd /tmp
  find /tmp -maxdepth 2 -name "${name}*.png" -exec cp -f {} "$OUT/screenshots/" \; 2>/dev/null || true

  status="pass"
  if [[ $code -ne 0 ]]; then
    status="fail"
    overall=1
  fi
  printf '{"flow":"%s","status":"%s","seconds":%s,"exit":%s}\n' "$name" "$status" "$elapsed" "$code" | tee -a "$SUMMARY"
  echo "flow=${name} status=${status} seconds=${elapsed}"
  echo "::endgroup::"
done

# Simulator + crash logs
xcrun simctl spawn booted log show --last 10m --style compact >"${OUT}/logs/simctl.log" 2>&1 || true
cp -f "$HOME/Library/Logs/DiagnosticReports/"*.ips "${OUT}/logs/" 2>/dev/null || true
cp -f "$HOME/Library/Logs/DiagnosticReports/"*.crash "${OUT}/logs/" 2>/dev/null || true

node "${ROOT}/scripts/ios-verify/summarize.mjs" "$OUT"
exit "$overall"
