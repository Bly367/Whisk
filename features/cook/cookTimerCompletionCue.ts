import { Vibration } from 'react-native';

export type CookTimerCompletionCuePorts = {
  playAudible: () => void | Promise<void>;
  playHaptic?: () => void | Promise<void>;
};

export async function fireCookTimerCompletionCues(
  newlyCompletedIds: readonly string[],
  ports: CookTimerCompletionCuePorts,
): Promise<void> {
  if (newlyCompletedIds.length === 0) return;
  await Promise.resolve(ports.playAudible());
  if (ports.playHaptic) {
    await Promise.resolve(ports.playHaptic());
  }
}

type AudioPlayer = {
  play: () => void;
  seekTo: (seconds: number) => void;
  release: () => void;
};

let audioPlayer: AudioPlayer | null = null;

export async function playDefaultCookTimerAudible(): Promise<void> {
  try {
    const { setAudioModeAsync, createAudioPlayer } = await import('expo-audio');
    await setAudioModeAsync({
      playsInSilentMode: true,
      allowsRecording: false,
      shouldPlayInBackground: false,
    });

    if (audioPlayer) {
      audioPlayer.seekTo(0);
      audioPlayer.play();
      return;
    }

    const player = createAudioPlayer(
      require('../../assets/sounds/cook-timer-done.wav'),
    );
    player.play();
    audioPlayer = player;
  } catch {
  }
}

export function playDefaultCookTimerHaptic(): void {
  try {
    Vibration.vibrate([0, 220, 100, 220]);
  } catch {
  }
}

export function createDefaultCookTimerCompletionCuePorts(): CookTimerCompletionCuePorts {
  return {
    playAudible: playDefaultCookTimerAudible,
    playHaptic: playDefaultCookTimerHaptic,
  };
}

export function resetCookTimerCompletionSoundForTests(): void {
  const previous = audioPlayer;
  audioPlayer = null;
  if (previous) {
    try {
      previous.release();
    } catch {
    }
  }
}
