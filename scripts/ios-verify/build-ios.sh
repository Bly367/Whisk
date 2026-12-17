#!/usr/bin/env bash
# expo prebuild + xcodebuild Release for iphonesimulator with embedded JS.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

export EXPO_PUBLIC_IOS_VERIFY=1
export RCT_NO_LAUNCH_PACKAGER=1

DERIVED="${IOS_DERIVED_DATA:-${ROOT}/build/DerivedData}"
mkdir -p "$DERIVED" "$ROOT/artifacts/ios-sim-verify/logs"

time_step() {
  local label="$1"
  shift
  local start end
  start=$(date +%s)
  "$@"
  end=$(date +%s)
  local elapsed=$((end - start))
  echo "TIMING ${label}=${elapsed}" | tee -a "$ROOT/artifacts/ios-sim-verify/logs/build-timings.txt"
  # Export for summarize (last wins)
  case "$label" in
    prebuild) echo "$elapsed" >"$ROOT/artifacts/ios-sim-verify/logs/prebuild.seconds" ;;
    pod) echo "$elapsed" >"$ROOT/artifacts/ios-sim-verify/logs/pod.seconds" ;;
    xcodebuild) echo "$elapsed" >"$ROOT/artifacts/ios-sim-verify/logs/xcodebuild.seconds" ;;
    cold_build|warm_build) echo "$elapsed" >"$ROOT/artifacts/ios-sim-verify/logs/build.seconds" ;;
  esac
}

BUILD_KIND="${IOS_BUILD_KIND:-cold}"
BUILD_START=$(date +%s)

time_step prebuild npx expo prebuild --platform ios --non-interactive --no-install

# Ensure verify flag is visible to the Release JS bundle step.
if [[ -f ios/.xcode.env ]]; then
  grep -q 'EXPO_PUBLIC_IOS_VERIFY' ios/.xcode.env || echo 'export EXPO_PUBLIC_IOS_VERIFY=1' >>ios/.xcode.env
fi
echo 'export EXPO_PUBLIC_IOS_VERIFY=1' >ios/.xcode.env.local
echo 'export NODE_BINARY='"$(command -v node)" >>ios/.xcode.env.local

pushd ios >/dev/null
time_step pod pod install

# xcworkspace is a directory; list the bundle itself, not its contents.
WORKSPACE="$(find . -maxdepth 1 -type d -name '*.xcworkspace' | head -1 | sed 's|^\./||')"
SCHEME="$(basename "${WORKSPACE%.xcworkspace}")"
if [[ -z "$WORKSPACE" || -z "$SCHEME" || ! -d "$WORKSPACE" ]]; then
  echo "No .xcworkspace after pod install" >&2
  ls -la >&2
  exit 1
fi
echo "Building scheme=${SCHEME} workspace=${WORKSPACE}"

time_step xcodebuild xcodebuild \
  -workspace "$WORKSPACE" \
  -scheme "$SCHEME" \
  -configuration Release \
  -sdk iphonesimulator \
  -derivedDataPath "$DERIVED" \
  -destination "generic/platform=iOS Simulator" \
  CODE_SIGNING_ALLOWED=NO \
  CODE_SIGNING_REQUIRED=NO \
  CODE_SIGN_IDENTITY="" \
  ONLY_ACTIVE_ARCH=NO \
  COMPILER_INDEX_STORE_ENABLE=NO

popd >/dev/null

APP_PATH="$(find "$DERIVED/Build/Products" -type d -name '*.app' | head -1)"
if [[ -z "$APP_PATH" ]]; then
  echo "No .app produced under ${DERIVED}" >&2
  exit 1
fi
echo "APP_PATH=${APP_PATH}" | tee "$ROOT/artifacts/ios-sim-verify/logs/app-path.txt"
echo "$APP_PATH" >"$ROOT/artifacts/ios-sim-verify/logs/app.path"

BUILD_END=$(date +%s)
BUILD_ELAPSED=$((BUILD_END - BUILD_START))
echo "TIMING ${BUILD_KIND}_build=${BUILD_ELAPSED}" | tee -a "$ROOT/artifacts/ios-sim-verify/logs/build-timings.txt"
echo "$BUILD_ELAPSED" >"$ROOT/artifacts/ios-sim-verify/logs/build.seconds"
