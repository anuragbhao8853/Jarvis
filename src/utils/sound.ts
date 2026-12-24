let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function playTone(
  ctx: AudioContext,
  frequency: number,
  startOffset: number,
  duration: number,
  volume = 0.08,
  type: OscillatorType = 'sine'
): void {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/** Crisp two-note acoustic chime when "Hey Jarvis" activates */
export function playWakeChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 523.25, 0, 0.16, 0.07, 'sine'); // C5
  playTone(ctx, 783.99, 0.075, 0.22, 0.06, 'sine'); // G5
}

/** Subtle confirmation chime when a command succeeds */
export function playSuccessChime(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  playTone(ctx, 659.25, 0, 0.14, 0.055, 'sine'); // E5
  playTone(ctx, 987.77, 0.06, 0.2, 0.045, 'sine'); // B5
}

/** Gentle harmonic alert when a countdown timer finishes */
export function playTimerAlarm(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  for (let i = 0; i < 3; i += 1) {
    const offset = i * 0.42;
    playTone(ctx, 783.99, offset, 0.18, 0.08, 'triangle');
    playTone(ctx, 1046.5, offset + 0.12, 0.22, 0.065, 'sine');
  }
}
