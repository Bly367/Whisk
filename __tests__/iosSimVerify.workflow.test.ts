import fs from 'node:fs';
import path from 'node:path';

/**
 * Characterization harness for the ios-sim-verify GitHub Actions workflow
 * and Maestro feature-map coverage. Does not modify the W8 CI contract tests.
 */
describe('ios-sim-verify workflow contract', () => {
  const root = path.join(__dirname, '..');
  const workflowPath = path.join(root, '.github', 'workflows', 'ios-sim-verify.yml');
  const workflow = fs.readFileSync(workflowPath, 'utf8');
  const maestroDir = path.join(root, '.maestro');

  it('defines ios-sim-verify on pull_request and workflow_dispatch', () => {
    expect(workflow).toMatch(/name:\s*ios-sim-verify/);
    expect(workflow).toContain('pull_request:');
    expect(workflow).toContain('workflow_dispatch:');
    expect(workflow).toContain('macos-15');
    expect(workflow).toContain('macos-26');
    expect(workflow).toContain('macos-26-retry');
    expect(workflow).toContain("always() && needs.macos-26.result != 'success'");
    // continue-on-error is invalid on a job that calls a reusable workflow.
    expect(workflow).not.toMatch(
      /macos-15:\s*\n(?:[ \t]+.+\n)*?[ \t]+continue-on-error:\s*true/,
    );
    expect(workflow).toContain('queue-watchdog');
    expect(workflow).toContain('10 * 60 * 1000');
    const runner = fs.readFileSync(path.join(root, '.github/workflows/ios-sim-verify-runner.yml'), 'utf8');
    expect(runner).toContain('runs-on: ${{ inputs.runner }}');
    // macos-15 cannot build Whisk (Xcode < 26.6). Skip inside the called workflow
    // so that job succeeds and does not redden the commit check.
    expect(runner).toContain("runner == \"macos-15\"");
    expect(runner).toContain('skip=true');
    expect(runner).toMatch(/Fail job on red flows[\s\S]*steps\.xcode\.outputs\.skip != 'true'/);
  });

  it('builds with expo prebuild and xcodebuild, caches pods/DerivedData/node_modules', () => {
    const runner = fs.readFileSync(path.join(root, '.github/workflows/ios-sim-verify-runner.yml'), 'utf8');
    expect(runner).toContain('scripts/ios-verify/build-ios.sh');
    expect(runner).toContain('Cache CocoaPods');
    expect(runner).toContain('Cache DerivedData');
    expect(runner).toContain('Cache node_modules');
    expect(runner).toContain('Cache Whisper tiny model');
  });

  it('runs Maestro, uploads artifacts, and comments the PR', () => {
    const runner = fs.readFileSync(path.join(root, '.github/workflows/ios-sim-verify-runner.yml'), 'utf8');
    expect(runner).toContain('scripts/ios-verify/run-flows.sh');
    expect(runner).toContain('upload-artifact@v4');
    expect(workflow).toContain('name: ios-sim-verify');
    expect(workflow).toContain('Comment PR with flow results');
    expect(runner).toContain('Fail job on red flows');
  });

  it('covers every feature-map smoke surface with a Maestro flow', () => {
    const required = [
      'home.yaml',
      'recipes.yaml',
      'add.yaml',
      'plan.yaml',
      'shop.yaml',
      'import-url.yaml',
      'import-share.yaml',
      'import-manual.yaml',
      'whisper.yaml',
    ];
    for (const file of required) {
      expect(fs.existsSync(path.join(maestroDir, file))).toBe(true);
    }
  });

  it('ships verify-only share and whisper routes gated by EXPO_PUBLIC_IOS_VERIFY', () => {
    const whisper = fs.readFileSync(path.join(root, 'app/verify/whisper.tsx'), 'utf8');
    const share = fs.readFileSync(path.join(root, 'app/verify/share.tsx'), 'utf8');
    expect(whisper).toContain("EXPO_PUBLIC_IOS_VERIFY === '1'");
    expect(share).toContain("EXPO_PUBLIC_IOS_VERIFY === '1'");
    expect(whisper).toContain('transcribeAudio');
    expect(share).toContain('useSharePayloadStore');
  });
});
