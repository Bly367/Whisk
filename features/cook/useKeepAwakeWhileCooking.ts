import { useEffect } from 'react';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

const COOK_KEEP_AWAKE_TAG = 'whisk-cook-mode';

export function useKeepAwakeWhileCooking(enabled = true): void {
  useEffect(() => {
    if (!enabled) return;

    let active = true;
    activateKeepAwakeAsync(COOK_KEEP_AWAKE_TAG).catch(() => {
    });

    return () => {
      if (!active) return;
      active = false;
      deactivateKeepAwake(COOK_KEEP_AWAKE_TAG);
    };
  }, [enabled]);
}

export { COOK_KEEP_AWAKE_TAG };
