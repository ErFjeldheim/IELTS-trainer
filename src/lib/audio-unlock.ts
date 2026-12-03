// Minimal valid 46-byte pure-silence PCM WAV (1 zero sample, 16-bit mono 44.1kHz)
const SILENT_WAV_DATA_URI =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAAA";

/**
 * Unlocks an HTMLAudioElement inside a user gesture so subsequent programmatic
 * `.play()` calls (e.g., after a 15-second Exam Mode preview countdown) succeed
 * across Chrome, Firefox, and Safari without triggering NotAllowedError.
 *
 * Uses unmuted playback of pure digital silence (0x0000) because Safari/WebKit
 * and stricter Chromium autoplay policies only grant unmuted autoplay permission
 * when `.play()` runs unmuted inside a user activation gesture.
 */
export function unlockAudioElement(audio: HTMLAudioElement | null): void {
  if (!audio) return;
  // Never disturb active real blob playback
  if (audio.src && audio.src.startsWith("blob:")) return;

  try {
    audio.muted = false;
    audio.src = SILENT_WAV_DATA_URI;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise
        .then(() => {
          // Only reset if real audio hasn't replaced src yet
          if (audio.src === SILENT_WAV_DATA_URI) {
            audio.pause();
            audio.currentTime = 0;
          }
        })
        .catch(() => {
          // Ignore if called outside a user gesture
        });
    } else {
      audio.pause();
    }
  } catch {
    // Ignore browser quirks
  }
}
