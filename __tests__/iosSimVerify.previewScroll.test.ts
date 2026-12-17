import fs from 'node:fs';
import path from 'node:path';

/**
 * Sixth simulator run: manual import reached Review import, but Save recipe
 * stayed below the fold. Share should wait for the failure code once the
 * deep link lands, not only the screen id (Open-dialog timing is flaky).
 */
const maestroDir = path.join(__dirname, '..', '.maestro');

function readFlow(name: string): string {
  return fs.readFileSync(path.join(maestroDir, name), 'utf8');
}

describe('ios-sim-verify preview and share waits', () => {
  it('scrolls Save recipe into view on the manual preview screen', () => {
    const manual = readFlow('import-manual.yaml');
    expect(manual).toContain('screen-import-preview');
    expect(manual).toContain('Save recipe');
    expect(manual.indexOf('Save recipe')).toBeGreaterThan(manual.indexOf('screen-import-preview'));
    expect(manual).toMatch(/visibilityPercentage:\s*100/);
  });

  it('treats share-import-failure-code as proof the share path ran', () => {
    const share = readFlow('import-share.yaml');
    const openAt = share.indexOf('openLink:');
    const failureAt = share.indexOf('share-import-failure-code');
    expect(openAt).toBeGreaterThan(-1);
    expect(failureAt).toBeGreaterThan(openAt);
  });
});
