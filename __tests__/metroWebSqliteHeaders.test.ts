import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('metro web sqlite headers', () => {
  it('sets cross-origin isolation headers so expo-sqlite sync APIs can use SharedArrayBuffer', () => {
    const source = readFileSync(join(__dirname, '../metro.config.js'), 'utf8');
    expect(source).toMatch(/Cross-Origin-Opener-Policy['"]\s*,\s*['"]same-origin['"]/);
    expect(source).toMatch(/Cross-Origin-Embedder-Policy['"]\s*,\s*['"]credentialless['"]/);
    expect(source).toMatch(/enhanceMiddleware/);
  });
});
