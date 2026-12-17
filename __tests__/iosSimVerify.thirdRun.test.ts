import fs from 'node:fs';
import path from 'node:path';

/**
 * Third simulator run:
 * - Create manually sits below the fold, so tapping it without a scroll stays on Add.
 * - The import submit button stays under the iOS keyboard.
 * - home.yaml clearState wipes Documents, so the Whisper model injected at boot is gone.
 */
const root = path.join(__dirname, '..');

function read(rel: string): string {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

describe('ios-sim-verify third-run fixes', () => {
  it('scrolls Create manually into view before opening the manual import screen', () => {
    const manual = read('.maestro/import-manual.yaml');
    const scrollAt = manual.indexOf('add-source-manual');
    const tapAt = manual.lastIndexOf('add-source-manual');
    expect(manual).toContain('scrollUntilVisible');
    expect(scrollAt).toBeGreaterThan(-1);
    expect(tapAt).toBeGreaterThan(scrollAt);
    expect(manual.indexOf('screen-import-manual')).toBeGreaterThan(tapAt);
  });

  it('centers the import submit control before tapping it', () => {
    const url = read('.maestro/import-url.yaml');
    expect(url).toMatch(/centerElement:\s*true/);
    const centerAt = url.indexOf('centerElement');
    const tapAt = url.indexOf('Import with pasted text');
    expect(tapAt).toBeGreaterThan(centerAt);
  });

  it('re-injects the Whisper model after clearState and before the whisper flow', () => {
    const script = read('scripts/ios-verify/run-flows.sh');
    const injectAt = script.indexOf('inject-whisper-model.sh');
    const whisperAt = script.indexOf('whisper');
    expect(injectAt).toBeGreaterThan(-1);
    expect(whisperAt).toBeGreaterThan(-1);
    expect(script.indexOf('inject-whisper-model.sh', script.indexOf('for name'))).toBeGreaterThan(-1);
    expect(script).toMatch(/if \[\[ "\$name" == "whisper" \]\]/);
  });
});
