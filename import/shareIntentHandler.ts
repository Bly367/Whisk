import { usePathname, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { useShareIntentContext } from 'expo-share-intent';

import { parseShareIntent } from '@/import/shareIntent';
import {
  shareIntentIdentity,
  shouldHandleShareIntent,
} from '@/import/shareIntentDedupe';
import { useSharePayloadStore } from '@/import/sharePayloadStore';

export function useShareIntentHandler() {
  const router = useRouter();
  const pathname = usePathname();
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntentContext();
  const lastHandledKey = useRef<string | null>(null);

  useEffect(() => {
    if (!hasShareIntent) {
      lastHandledKey.current = null;
      return;
    }
    if (!shareIntent) {
      return;
    }

    const intentKey = shareIntentIdentity(shareIntent);
    if (
      !shouldHandleShareIntent({
        hasShareIntent,
        intentKey,
        lastHandledKey: lastHandledKey.current,
      })
    ) {
      return;
    }

    if (__DEV__) {
      console.log('[Share] Received share intent with keys:', {
        hasText: !!shareIntent.text,
        hasWebUrl: !!shareIntent.webUrl,
        hasFiles: !!shareIntent.files,
        hasMeta: !!shareIntent.meta,
        type: shareIntent.type,
        textLength: shareIntent.text?.length || 0,
        textPreview: shareIntent.text?.slice(0, 100),
        filesCount: shareIntent.files?.length || 0,
      });
    }

    const parsed = parseShareIntent(shareIntent);
    if (!parsed) {
      resetShareIntent();
      return;
    }

    lastHandledKey.current = intentKey;
    useSharePayloadStore.getState().setPayload(parsed);
    if (pathname !== '/import/share') {
      router.navigate('/import/share');
    }
    resetShareIntent();
  }, [hasShareIntent, shareIntent, resetShareIntent, router, pathname]);

  return { hasShareIntent, shareIntent };
}
