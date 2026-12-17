/**
 * CI / Maestro-only share-payload injector. Built when EXPO_PUBLIC_IOS_VERIFY=1.
 * Closest automated substitute for the real OS share sheet: seeds
 * useSharePayloadStore then navigates to /import/share.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { useSharePayloadStore } from '@/import/sharePayloadStore';

const VERIFY_ENABLED = process.env.EXPO_PUBLIC_IOS_VERIFY === '1';

const DEFAULT_TEXT = `Simple Pasta

Ingredients:
1 lb pasta
2 tbsp olive oil
3 cloves garlic
Salt and pepper to taste

Instructions:
1. Boil pasta according to package
2. Saute garlic in oil
3. Toss pasta with garlic oil
4. Season and serve`;

export default function VerifyShareScreen() {
  const params = useLocalSearchParams<{ text?: string; url?: string }>();
  const [status, setStatus] = useState(VERIFY_ENABLED ? 'seeding' : 'disabled');

  useEffect(() => {
    if (!VERIFY_ENABLED) return;
    const text = typeof params.text === 'string' && params.text.length > 0 ? params.text : DEFAULT_TEXT;
    const url = typeof params.url === 'string' && params.url.length > 0 ? params.url : undefined;
    useSharePayloadStore.getState().setPayload({
      text,
      sharedText: text,
      url,
    });
    setStatus('navigating');
    router.replace('/import/share');
  }, [params.text, params.url]);

  return (
    <Screen testID="screen-verify-share" showSyncStatus={false}>
      <View style={styles.wrap}>
        <Text variant="title1">Share verify</Text>
        <Text testID="verify-share-status" variant="body">
          {status}
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12, padding: 16 },
});
