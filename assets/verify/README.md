# iOS sim verify fixtures

- `whisper-fixture.wav` — 16 kHz mono PCM, derived from the public-domain [whisper.cpp JFK sample](https://github.com/ggerganov/whisper.cpp/blob/master/samples/jfk.wav). Used only by `app/verify/whisper.tsx` when `EXPO_PUBLIC_IOS_VERIFY=1`.

The Whisper weights (`ggml-tiny.en.bin`) are **not** checked in. The `ios-sim-verify` workflow downloads them into `.cache/whisper-models` and injects them into the simulator app Documents directory via `scripts/ios-verify/inject-whisper-model.sh`.
