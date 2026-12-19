import fs from 'fs';
import path from 'path';

import type { ShareIntent } from 'expo-share-intent';

import {
  shareIntentIdentity,
  shouldHandleShareIntent,
} from '@/import/shareIntentDedupe';

function intent(partial: Partial<ShareIntent> = {}): ShareIntent {
  return {
    text: null,
    webUrl: null,
    files: null,
    meta: undefined,
    type: null,
    ...partial,
  };
}

describe('shareIntentHandler dedupe (no timer)', () => {
  it('builds a stable identity from text, webUrl, type, and file paths', () => {
    const a = shareIntentIdentity(
      intent({
        text: 'hello',
        webUrl: 'https://example.com/a',
        type: 'weburl',
        files: [
          {
            path: '/tmp/a.jpg',
            mimeType: 'image/jpeg',
            fileName: 'a.jpg',
            size: null,
            width: null,
            height: null,
            duration: null,
          },
        ],
      }),
    );
    const b = shareIntentIdentity(
      intent({
        text: 'hello',
        webUrl: 'https://example.com/a',
        type: 'weburl',
        files: [
          {
            path: '/tmp/a.jpg',
            mimeType: 'image/jpeg',
            fileName: 'a.jpg',
            size: null,
            width: null,
            height: null,
            duration: null,
          },
        ],
      }),
    );
    const c = shareIntentIdentity(
      intent({
        text: 'hello',
        webUrl: 'https://example.com/b',
        type: 'weburl',
      }),
    );
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });

  it('skips re-handling the same intent key while hasShareIntent stays true', () => {
    const key = shareIntentIdentity(intent({ webUrl: 'https://example.com/r' }));
    expect(
      shouldHandleShareIntent({
        hasShareIntent: true,
        intentKey: key,
        lastHandledKey: null,
      }),
    ).toBe(true);
    expect(
      shouldHandleShareIntent({
        hasShareIntent: true,
        intentKey: key,
        lastHandledKey: key,
      }),
    ).toBe(false);
  });

  it('allows a new intent after the previous one was cleared', () => {
    const first = shareIntentIdentity(intent({ webUrl: 'https://example.com/1' }));
    const second = shareIntentIdentity(intent({ webUrl: 'https://example.com/2' }));
    expect(
      shouldHandleShareIntent({
        hasShareIntent: false,
        intentKey: null,
        lastHandledKey: first,
      }),
    ).toBe(false);
    expect(
      shouldHandleShareIntent({
        hasShareIntent: true,
        intentKey: second,
        lastHandledKey: null,
      }),
    ).toBe(true);
  });

  it('does not use setTimeout as a navigation race workaround', () => {
    const src = fs.readFileSync(
      path.join(__dirname, '../import/shareIntentHandler.ts'),
      'utf8',
    );
    expect(src).not.toMatch(/\bsetTimeout\b/);
  });
});
