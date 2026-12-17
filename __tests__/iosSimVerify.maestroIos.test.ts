import fs from 'node:fs';
import path from 'node:path';

/**
 * Second simulator run: hideKeyboard failed on the paste field, and the
 * Open-in sheet stayed up because the helper matched the short label
 * "Open in" with no wait. Maestro text checks are not substring matches
 * unless the selector is a regex.
 */
const maestroDir = path.join(__dirname, '..', '.maestro');

function readFlow(name: string): string {
  return fs.readFileSync(path.join(maestroDir, name), 'utf8');
}

describe('ios-sim-verify Maestro second-run iOS fixes', () => {
  it('waits for the full Open in Whisk alert before tapping Open', () => {
    const helper = readFlow('dismiss-open-link.yaml');
    expect(helper).toContain('extendedWaitUntil');
    expect(helper).toMatch(/Open in .\*Whisk/);
    expect(helper).toMatch(/optional:\s*true/);
    expect(helper).toMatch(/below:/);
  });

  it('dismisses the keyboard by tapping the screen title, not hideKeyboard', () => {
    const url = readFlow('import-url.yaml');
    expect(url).not.toContain('hideKeyboard');
    expect(url).toContain('Paste a link');
    const titleAt = url.indexOf('Paste a link');
    const submitAt = url.indexOf('id: import-url-submit');
    expect(titleAt).toBeGreaterThan(-1);
    expect(submitAt).toBeGreaterThan(titleAt);

    const manual = readFlow('import-manual.yaml');
    expect(manual).not.toContain('hideKeyboard');
    expect(manual).toContain('manual-title');
    const continueAt = manual.indexOf('id: manual-continue');
    expect(continueAt).toBeGreaterThan(manual.indexOf('manual-steps'));
  });
});
