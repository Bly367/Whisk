/**
 * CI / Maestro-only whisper.rn probe. Built when EXPO_PUBLIC_IOS_VERIFY=1.
 * Exercises the native ConcurrentFunctionDefinition path with a bundled WAV
 * and a model file pre-seeded into the app Documents directory by the
 * ios-sim-verify workflow. Not a user-facing screen.
 */
import { Asset } from 'expo-asset';
import * as FileSystem from 'expo-file-system/legacy';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { checkWhisperModelStatus, transcribeAudio } from '@/import/transcribe/whisper';

const VERIFY_ENABLED = process.env.EXPO_PUBLIC_IOS_VERIFY === '1';

type Status = 'disabled' | 'starting' | 'transcribing' | 'ok' | 'error';

export default function VerifyWhisperScreen() {
  const [status, setStatus] = useState<Status>(VERIFY_ENABLED ? 'starting' : 'disabled');
  const [detail, setDetail] = useState<string>('');

  useEffect(() => {
    if (!VERIFY_ENABLED) return;
    let cancelled = false;

    (async () => {
      try {
        const model = await checkWhisperModelStatus('tiny');
        if (!model.ready) {
          if (!cancelled) {
            setStatus('error');
            setDetail(
              'model_not_ready: expected ggml-tiny.en.bin in Documents (CI inject-whisper-model.sh)',
            );
          }
          return;
        }

        const asset = Asset.fromModule(require('../../assets/verify/whisper-fixture.wav'));
        await asset.downloadAsync();
        const uri = asset.localUri ?? asset.uri;
        if (!uri) {
          if (!cancelled) {
            setStatus('error');
            setDetail('fixture_missing');
          }
          return;
        }

        // whisper.rn wants a filesystem path; normalize into cache.
        const dest = `${FileSystem.cacheDirectory}whisper-fixture.wav`;
        await FileSystem.copyAsync({ from: uri, to: dest });
        const audioPath = dest.replace('file://', '');

        if (!cancelled) setStatus('transcribing');
        const result = await transcribeAudio(audioPath, { modelSize: 'tiny', language: 'en' });
        if (cancelled) return;

        if (result.ok) {
          setStatus('ok');
          setDetail(result.result.text.trim() || '(empty transcript)');
        } else {
          setStatus('error');
          setDetail(`${result.error.code}: ${result.error.message}`);
        }
      } catch (error) {
        if (cancelled) return;
        setStatus('error');
        setDetail(error instanceof Error ? error.message : String(error));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Screen testID="screen-verify-whisper" showSyncStatus={false}>
      <View style={styles.wrap}>
        <Text variant="title1">Whisper verify</Text>
        <Text testID="verify-whisper-status" variant="body">
          {status}
        </Text>
        <Text testID="verify-whisper-detail" variant="caption" tone="secondary" selectable>
          {detail}
        </Text>
        {status === 'ok' ? (
          <Text testID="verify-whisper-ok" variant="body">
            pass
          </Text>
        ) : null}
        {status === 'error' ? (
          <Text testID="verify-whisper-error" variant="body" tone="error">
            fail
          </Text>
        ) : null}
        {status === 'disabled' ? (
          <Text testID="verify-whisper-disabled" variant="body" tone="secondary">
            Set EXPO_PUBLIC_IOS_VERIFY=1 for CI builds.
          </Text>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12, padding: 16 },
});
