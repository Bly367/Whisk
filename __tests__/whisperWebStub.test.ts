import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Expo web must not evaluate whisper.rn at import time.
 * Metro resolves `whisper.web.ts` on web; Jest keeps using native `whisper.ts`.
 */
describe('web Whisper stub', () => {
  it('transcribes as unavailable and never loads whisper.rn', async () => {
    const web =
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      require('@/import/transcribe/whisper.web') as typeof import('@/import/transcribe/whisper.web');

    const result = await web.transcribeAudio('/tmp/audio.wav');
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe('model_not_downloaded');
    expect(result.error.message).toMatch(/web/i);

    await expect(web.checkWhisperModelStatus()).resolves.toEqual({
      ready: false,
      progress: null,
    });

    const download = await web.downloadWhisperModel();
    expect(download.ok).toBe(false);
    if (download.ok) return;
    expect(download.error.code).toBe('model_not_downloaded');

    const source = readFileSync(join(__dirname, '../import/transcribe/whisper.web.ts'), 'utf8');
    expect(source).not.toMatch(/from ['"]whisper\.rn['"]/);
    expect(source).not.toMatch(/require\(['"]whisper\.rn['"]\)/);
    expect(source).not.toMatch(/import\(['"]whisper\.rn['"]\)/);
  });

  it('keeps native whisper.ts importing whisper.rn', () => {
    const source = readFileSync(join(__dirname, '../import/transcribe/whisper.ts'), 'utf8');
    expect(source).toMatch(/from ['"]whisper\.rn['"]/);
  });
});
