"use client";

export type NotificationSoundKind =
  | "session"
  | "order"
  | "checkout"
  | "cancel"
  | "success";

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  return sharedAudioCtx;
}

/**
 * Unlocks Web Audio API on first user gesture so real-time alerts always play cleanly.
 */
export async function unlockNotificationAudio(): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
    return ctx.state === "running";
  } catch {
    return false;
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  volume = 0.22,
  type: OscillatorType = "sine"
) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/**
 * Plays distinct, pleasant synthesized chimes for Admin & Customer events without external audio files.
 */
export async function playNotificationSound(
  kind: NotificationSoundKind
): Promise<void> {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
  } catch {
    return;
  }

  if (ctx.state !== "running") return;

  switch (kind) {
    case "session":
      // Two-note ascending chime for new session request
      playTone(ctx, 587.33, 0, 0.18, 0.24, "triangle");
      playTone(ctx, 880.0, 0.16, 0.28, 0.26, "triangle");
      break;
    case "order":
      // Crisp double-bell kitchen chime for new customer order
      playTone(ctx, 783.99, 0, 0.16, 0.26, "sine");
      playTone(ctx, 1046.5, 0.14, 0.22, 0.28, "sine");
      playTone(ctx, 1046.5, 0.36, 0.26, 0.24, "sine");
      break;
    case "checkout":
      // Distinctive three-note checkout alert chime
      playTone(ctx, 659.25, 0, 0.15, 0.25, "triangle");
      playTone(ctx, 783.99, 0.15, 0.15, 0.26, "triangle");
      playTone(ctx, 1046.5, 0.3, 0.32, 0.28, "triangle");
      break;
    case "cancel":
      // Soft descending double-tone for order cancellation
      playTone(ctx, 493.88, 0, 0.16, 0.2, "sine");
      playTone(ctx, 369.99, 0.16, 0.24, 0.2, "sine");
      break;
    case "success":
    default:
      playTone(ctx, 523.25, 0, 0.14, 0.2, "sine");
      playTone(ctx, 659.25, 0.13, 0.22, 0.22, "sine");
      break;
  }
}
