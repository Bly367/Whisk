
import { extractAudioFromVideo, cleanupAudioFile } from './audioExtract';
import { transcribeAudio, checkWhisperModelStatus, downloadWhisperModel } from './whisper';
import type { AudioExtractError } from './audioExtract';
import type { WhisperError, WhisperTranscriptResult } from './whisper';

export type { WhisperTranscriptResult, AudioExtractError, WhisperError };
export { checkWhisperModelStatus, downloadWhisperModel };

export type TranscribeVideoError = {
  code: 'audio_extraction_failed' | 'transcription_failed' | 'file_not_found';
  message: string;
  details?: AudioExtractError | WhisperError;
};

export async function transcribeVideo(
  videoPath: string,
  options?: {
    language?: 'en' | 'auto';
    modelSize?: 'tiny' | 'base';
    onProgress?: (
      stage: 'downloading_model' | 'extracting' | 'transcribing',
      progress: number,
    ) => void;
  },
): Promise<
  | { ok: true; transcript: string; metadata: WhisperTranscriptResult }
  | { ok: false; error: TranscribeVideoError }
> {
  options?.onProgress?.('extracting', 0);

  const audioResult = await extractAudioFromVideo(videoPath);
  if (!audioResult.ok) {
    return {
      ok: false,
      error: {
        code: 'audio_extraction_failed',
        message: audioResult.error.message,
        details: audioResult.error,
      },
    };
  }

  options?.onProgress?.('extracting', 1.0);

  const { audioPath } = audioResult.result;

  try {
    const transcriptResult = await transcribeAudio(audioPath, {
      language: options?.language,
      modelSize: options?.modelSize,
      onProgress: (stage, progress) => {
        if (options?.onProgress) {
          options.onProgress(stage, progress);
        }
      },
    });

    if (!transcriptResult.ok) {
      return {
        ok: false,
        error: {
          code: 'transcription_failed',
          message: transcriptResult.error.message,
          details: transcriptResult.error,
        },
      };
    }

    return {
      ok: true,
      transcript: transcriptResult.result.text,
      metadata: transcriptResult.result,
    };
  } finally {
    await cleanupAudioFile(audioPath);
  }
}
