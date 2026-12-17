import fs from 'node:fs';
import path from 'node:path';

/**
 * Fourth simulator run: both import forms stayed on screen with the keyboard
 * up. Submit never fired. Manual steps were typed into the ingredients field
 * because Steps was still under the keyboard.
 */
const maestroDir = path.join(__dirname, '..', '.maestro');

function readFlow(name: string): string {
  return fs.readFileSync(path.join(maestroDir, name), 'utf8');
}

describe('ios-sim-verify keyboard-covered import controls', () => {
  it('requires the import submit control to be fully visible before the tap', () => {
    const url = readFlow('import-url.yaml');
    expect(url).toMatch(/visibilityPercentage:\s*100/);
    expect(url.indexOf('visibilityPercentage')).toBeLessThan(url.indexOf('Import with pasted text'));
    expect(url).toContain('Import with pasted text');
  });

  it('scrolls the manual Steps field into view before typing steps', () => {
    const manual = readFlow('import-manual.yaml');
    const stepsField = manual.indexOf('id: manual-steps');
    const stepsText = manual.indexOf('1. Simmer');
    expect(manual).toContain('scrollUntilVisible');
    expect(stepsField).toBeGreaterThan(-1);
    expect(stepsText).toBeGreaterThan(stepsField);
    const scrollBeforeSteps = manual.lastIndexOf('scrollUntilVisible', stepsField);
    expect(scrollBeforeSteps).toBeGreaterThan(manual.indexOf('manual-ingredients'));
    expect(manual).toMatch(/visibilityPercentage:\s*100/);
    expect(manual).toContain('Review before saving');
  });
});
