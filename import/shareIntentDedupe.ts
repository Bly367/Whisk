import type { ShareIntent } from 'expo-share-intent';

export function shareIntentIdentity(intent: ShareIntent): string {
  return JSON.stringify({
    text: intent.text ?? null,
    webUrl: intent.webUrl ?? null,
    type: intent.type ?? null,
    files: intent.files?.map((f) => f.path) ?? null,
  });
}

export function shouldHandleShareIntent(input: {
  hasShareIntent: boolean;
  intentKey: string | null;
  lastHandledKey: string | null;
}): boolean {
  if (!input.hasShareIntent || !input.intentKey) {
    return false;
  }
  return input.intentKey !== input.lastHandledKey;
}
