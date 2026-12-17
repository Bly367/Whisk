import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * boot-sim.sh must survive Xcode 26.6 simulator catalogs.
 * macos-26 lists iPhone 17 / iPhone 16e and no device named exactly "iPhone 16".
 * A missing name plus `set -euo pipefail` must not abort before the fallback.
 */
const IPHONE_17 = '363C65B2-A30C-46C7-ABF7-ED35C51822BA';
const IPHONE_16E = 'F44E0745-27DF-4470-AF55-AD2ACEDB136E';
const IPHONE_16 = '11111111-2222-3333-4444-555555555555';

const XCODE_26_LIST = `== Devices ==
-- iOS 26.5 --
    iPhone 17 Pro (${IPHONE_17.replace('363C', 'AAAA')}) (Shutdown)
    iPhone 17 Pro Max (261B5627-D05B-49B7-B58C-4721D84B9573) (Shutdown)
    iPhone Air (2A9448AD-BAE0-4F70-A052-B0D6C22D55CD) (Shutdown)
    iPhone 17 (${IPHONE_17}) (Shutdown)
    iPhone 16e (${IPHONE_16E}) (Shutdown)
`;

const WITH_IPHONE_16 = `== Devices ==
-- iOS 18.0 --
    iPhone 16e (${IPHONE_16E}) (Shutdown)
    iPhone 16 (${IPHONE_16}) (Shutdown)
    iPhone 17 (${IPHONE_17}) (Shutdown)
`;

function runBoot(list: string, device: string): { status: number; stdout: string; stderr: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'boot-sim-'));
  const bin = path.join(dir, 'xcrun');
  fs.writeFileSync(
    bin,
    `#!/usr/bin/env bash
set -euo pipefail
if [ "\${1:-}" != "simctl" ]; then
  echo "unexpected xcrun $*" >&2
  exit 2
fi
shift
cmd="\${1:-}"
shift || true
case "$cmd" in
  list)
    cat <<'EOF'
${list}
EOF
    ;;
  boot|bootstatus)
    exit 0
    ;;
  *)
    echo "unexpected simctl $cmd $*" >&2
    exit 2
    ;;
esac
`,
    { mode: 0o755 },
  );

  const script = path.join(__dirname, '..', 'scripts', 'ios-verify', 'boot-sim.sh');
  try {
    const stdout = execFileSync('bash', [script], {
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${dir}:${process.env.PATH ?? ''}`,
        IOS_SIM_DEVICE: device,
      },
    });
    return { status: 0, stdout, stderr: '' };
  } catch (error) {
    const err = error as { status?: number; stdout?: string; stderr?: string };
    return {
      status: err.status ?? 1,
      stdout: err.stdout ?? '',
      stderr: err.stderr ?? '',
    };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

describe('ios-sim-verify simulator boot', () => {
  it('boots iPhone 17 when the requested iPhone 16 is absent from the Xcode 26.6 catalog', () => {
    const result = runBoot(XCODE_26_LIST, 'iPhone 16');
    expect(result.stderr).not.toMatch(/No iPhone simulator available/);
    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe(IPHONE_17);
  });

  it('does not treat iPhone 16e as an exact iPhone 16 match', () => {
    const result = runBoot(WITH_IPHONE_16, 'iPhone 16');
    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe(IPHONE_16);
  });

  it('fails the workflow install step when boot-sim prints no UDID', () => {
    const runner = fs.readFileSync(
      path.join(__dirname, '..', '.github/workflows/ios-sim-verify-runner.yml'),
      'utf8',
    );
    expect(runner).toMatch(/UDID.*boot-sim/);
    expect(runner).toMatch(/\[\[\s*!\s*"\$UDID"\s*=~\s*\^\[A-F0-9-\]\{36\}\$/);
  });
});
