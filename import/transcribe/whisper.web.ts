/**
 * Web stub for on-device Whisper.
 * Metro loads this file on web so the tab shell can boot without `whisper.rn`.
 * Native transcription stays in `whisper.ts`.
 */

export type WhisperTranscriptResult = {
  text: string;
  segments?: {
    start: number;
    end: number;
    text: string;
  }[];
  language?: string;
  durationMs: number;
};

export type WhisperError = {
  code:
    | 'model_not_downloaded'
    | 'transcription_failed'
    | 'audio_load_failed'
    | 'unsupported_format'
    | 'out_of_memory';
  message: string;
  originalError?: unknown;
};

const WEB_UNAVAILABLE: WhisperError = {
  code: 'model_not_downloaded',
  message: 'Whisper transcription is not available on web. Use the iOS or Android app.',
};

export async function transcribeAudio(
  _audioPath: string,
  _options?: {
    language?: 'en' | 'auto';
    modelSize?: 'tiny' | 'base';
    onProgress?: (stage: 'downloading_model' | 'transcribing', progress: number) => void;
  },
): Promise<{ ok: true; result: WhisperTranscriptResult } | { ok: false; error: WhisperError }> {
  return { ok: false, error: WEB_UNAVAILABLE };
}

export async function checkWhisperModelStatus(
  _modelSize: 'tiny' | 'base' = 'tiny',
): Promise<{ ready: boolean; progress: number | null }> {
  return { ready: false, progress: null };
}

export async function downloadWhisperModel(
  _modelSize: 'tiny' | 'base' = 'tiny',
  _onProgress?: (progress: number) => void,
): Promise<{ ok: true } | { ok: false; error: WhisperError }> {
  return { ok: false, error: WEB_UNAVAILABLE };
}
