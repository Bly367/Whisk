import fs from 'node:fs';
import path from 'node:path';

/**
 * Fifth simulator run still left the keyboard up. Screen scroll views keep
 * the keyboard open, so Maestro taps land on the keyboard instead of Import.
 * Dragging the form must dismiss the keyboard before those taps.
 */
const root = path.join(__dirname, '..');

describe('ios-sim-verify keyboard dismiss on form drag', () => {
  it('dismisses the keyboard when a Screen form is dragged', () => {
    const screen = fs.readFileSync(path.join(root, 'components/ui/Screen.tsx'), 'utf8');
    expect(screen).toMatch(/keyboardDismissMode=["']on-drag["']/);
  });

  it('drags import forms before tapping submit or Continue', () => {
    const url = fs.readFileSync(path.join(root, '.maestro/import-url.yaml'), 'utf8');
    const manual = fs.readFileSync(path.join(root, '.maestro/import-manual.yaml'), 'utf8');
    const urlSwipe = url.lastIndexOf('swipe:');
    const urlTap = url.indexOf('Import with pasted text');
    expect(url.slice(urlSwipe, urlTap)).toContain('direction: DOWN');
    expect(urlTap).toBeGreaterThan(urlSwipe);

    const manualSwipe = manual.lastIndexOf('swipe:');
    const manualTap = manual.indexOf('Review before saving');
    expect(manual.slice(manualSwipe, manualTap)).toContain('direction: DOWN');
    expect(manualTap).toBeGreaterThan(manualSwipe);
  });
});
