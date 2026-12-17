import fs from 'node:fs';
import path from 'node:path';

/**
 * Maestro flows must survive two iOS Simulator behaviors seen on the first
 * real run: the system "Open in Whisk?" sheet after whisk:// links, and the
 * software keyboard covering Import / Continue.
 */
const maestroDir = path.join(__dirname, '..', '.maestro');

function readFlow(name: string): string {
  return fs.readFileSync(path.join(maestroDir, name), 'utf8');
}

describe('ios-sim-verify Maestro iOS dialogs and keyboard', () => {
  const flows = [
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

  it('dismisses the iOS Open-in-Whisk sheet in every launch flow', () => {
    const helper = readFlow('dismiss-open-link.yaml');
    expect(helper).toContain('Open in');
    expect(helper).toMatch(/tapOn:\s*Open/);
    for (const file of flows) {
      expect(readFlow(file)).toContain('dismiss-open-link.yaml');
    }
  });

  it('confirms the deep-link sheet after whisk verify links', () => {
    for (const file of ['import-share.yaml', 'whisper.yaml']) {
      const flow = readFlow(file);
      const openAt = flow.indexOf('openLink:');
      expect(openAt).toBeGreaterThan(-1);
      expect(flow.indexOf('dismiss-open-link.yaml', openAt)).toBeGreaterThan(openAt);
    }
  });

  it('hides the keyboard before import submit and manual continue', () => {
    const url = readFlow('import-url.yaml');
    const hideAt = url.indexOf('hideKeyboard');
    const submitAt = url.indexOf('import-url-submit');
    expect(hideAt).toBeGreaterThan(-1);
    expect(submitAt).toBeGreaterThan(hideAt);

    const manual = readFlow('import-manual.yaml');
    const manualHide = manual.indexOf('hideKeyboard');
    const continueAt = manual.indexOf('manual-continue');
    expect(manualHide).toBeGreaterThan(-1);
    expect(continueAt).toBeGreaterThan(manualHide);
  });
});
