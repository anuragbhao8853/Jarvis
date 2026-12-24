import { useEffect, useRef } from 'react';
import type { AssistantPhase } from '../types/assistant';

interface VoiceOrbProps {
  phase: AssistantPhase;
  audioLevel: number;
  wakePhrase: string;
  onPress: () => void;
  disabled?: boolean;
}

const PHASE_PALETTE: Record<
  AssistantPhase,
  { primary: string; secondary: string; core: string; speed: number; label: string }
> = {
  standby: {
    primary: 'rgba(148, 163, 184, 0.34)',
    secondary: 'rgba(100, 116, 139, 0.22)',
    core: 'rgba(148, 163, 184, 0.12)',
    speed: 0.45,
    label: 'Tap to start listening',
  },
  'wake-listening': {
    primary: 'rgba(59, 130, 246, 0.62)',
    secondary: 'rgba(96, 165, 250, 0.32)',
    core: 'rgba(37, 99, 235, 0.16)',
    speed: 0.85,
    label: 'Listening for wake word',
  },
  capturing: {
    primary: 'rgba(96, 165, 250, 0.92)',
    secondary: 'rgba(56, 189, 248, 0.56)',
    core: 'rgba(59, 130, 246, 0.28)',
    speed: 1.9,
    label: 'Listening to your command',
  },
  thinking: {
    primary: 'rgba(245, 158, 11, 0.85)',
    secondary: 'rgba(96, 165, 250, 0.55)',
    core: 'rgba(245, 158, 11, 0.18)',
    speed: 2.3,
    label: 'Processing command',
  },
  speaking: {
    primary: 'rgba(52, 211, 153, 0.82)',
    secondary: 'rgba(56, 189, 248, 0.48)',
    core: 'rgba(16, 185, 129, 0.18)',
    speed: 1.65,
    label: 'Speaking response',
  },
  error: {
    primary: 'rgba(248, 113, 113, 0.78)',
    secondary: 'rgba(251, 146, 60, 0.42)',
    core: 'rgba(239, 68, 68, 0.16)',
    speed: 0.55,
    label: 'Tap to retry',
  },
};

export function VoiceOrb({ phase, audioLevel, wakePhrase, onPress, disabled }: VoiceOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const levelRef = useRef(audioLevel);
  const phaseRef = useRef(phase);

  useEffect(() => {
    levelRef.current = audioLevel;
  }, [audioLevel]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let frameId = 0;
    let time = 0;
    let smoothedLevel = 0;

    const size = 280;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    const cx = size / 2;
    const cy = size / 2;

    const draw = () => {
      const currentPhase = phaseRef.current;
      const palette = PHASE_PALETTE[currentPhase];

      const syntheticPulse =
        currentPhase === 'speaking'
          ? 0.25 + 0.18 * Math.sin(time * 5.2) * Math.cos(time * 2.1)
          : currentPhase === 'thinking'
            ? 0.22 + 0.08 * Math.sin(time * 3.8)
            : currentPhase === 'wake-listening'
              ? 0.07 + 0.04 * Math.sin(time * 2.1)
              : currentPhase === 'capturing'
                ? 0.16
                : 0.02;

      const targetLevel = Math.max(levelRef.current, syntheticPulse);
      smoothedLevel += (targetLevel - smoothedLevel) * 0.16;

      if (!prefersReducedMotion) {
        time += 0.016 * palette.speed;
      }

      ctx.clearRect(0, 0, size, size);

      // Ambient radial glow behind the orb
      const ambientRadius = 112 + smoothedLevel * 28;
      const ambient = ctx.createRadialGradient(cx, cy, 18, cx, cy, ambientRadius);
      ambient.addColorStop(0, palette.core);
      ambient.addColorStop(0.58, 'rgba(15, 23, 42, 0.08)');
      ambient.addColorStop(1, 'rgba(11, 13, 17, 0)');
      ctx.fillStyle = ambient;
      ctx.beginPath();
      ctx.arc(cx, cy, ambientRadius, 0, Math.PI * 2);
      ctx.fill();

      // Subtle machined outer bezel ring
      const bezelRadius = 92;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, bezelRadius, 0, Math.PI * 2);
      ctx.stroke();

      // Inner dark glass disc
      const discGrad = ctx.createRadialGradient(cx - 20, cy - 28, 12, cx, cy, 88);
      discGrad.addColorStop(0, 'rgba(30, 36, 48, 0.92)');
      discGrad.addColorStop(1, 'rgba(12, 15, 22, 0.98)');
      ctx.fillStyle = discGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, 86, 0, Math.PI * 2);
      ctx.fill();

      // Clip harmonic wave ribbons inside the glass disc
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 84, 0, Math.PI * 2);
      ctx.clip();

      const ribbons = 4;
      for (let r = 0; r < ribbons; r += 1) {
        const amp = (10 + r * 5) * (0.45 + smoothedLevel * 2.1);
        const freq = 0.028 + r * 0.008;
        const phaseOffset = time * (1.2 + r * 0.35) + r * 1.4;
        const verticalShift = (r - 1.5) * 4;

        ctx.beginPath();
        for (let x = cx - 90; x <= cx + 90; x += 2) {
          const norm = (x - cx) / 84;
          const envelope = Math.max(0, 1 - norm * norm);
          const wave =
            Math.sin((x - cx) * freq + phaseOffset) * amp * envelope +
            Math.cos((x - cx) * (freq * 1.7) - phaseOffset * 0.8) * (amp * 0.38) * envelope;
          const y = cy + verticalShift + wave;
          if (x === cx - 90) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }

        ctx.strokeStyle = r % 2 === 0 ? palette.primary : palette.secondary;
        ctx.lineWidth = r === 0 ? 2.6 : 1.5;
        ctx.globalAlpha = 0.92 - r * 0.16;
        ctx.stroke();
      }
      ctx.restore();

      // Fine rotating progress arc during thinking
      if (currentPhase === 'thinking') {
        ctx.save();
        ctx.strokeStyle = palette.primary;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        const start = time * 2.6;
        ctx.beginPath();
        ctx.arc(cx, cy, bezelRadius, start, start + Math.PI * 0.65);
        ctx.stroke();
        ctx.restore();
      }

      // Reactive outer halo ring while capturing or speaking
      if (currentPhase === 'capturing' || currentPhase === 'speaking') {
        const ringRadius = bezelRadius + 8 + smoothedLevel * 22;
        ctx.save();
        ctx.strokeStyle = palette.secondary;
        ctx.globalAlpha = Math.min(0.65, 0.2 + smoothedLevel * 0.7);
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      frameId = window.requestAnimationFrame(draw);
    };

    draw();

    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, []);

  const palette = PHASE_PALETTE[phase];
  const ariaLabel =
    phase === 'standby'
      ? 'Start Jarvis hands-free listening'
      : phase === 'wake-listening'
        ? `Listening for ${wakePhrase}. Tap to give a command now.`
        : phase === 'capturing'
          ? 'Stop capturing command'
          : 'Interact with Jarvis';

  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        onClick={onPress}
        disabled={disabled}
        aria-label={ariaLabel}
        className="group relative flex h-[240px] w-[240px] sm:h-[272px] sm:w-[272px] cursor-pointer items-center justify-center rounded-full transition-transform duration-200 ease-out hover:scale-[1.02] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-4 focus-visible:ring-offset-[#0B0D11] disabled:cursor-not-allowed disabled:opacity-60"
      >
        <canvas
          ref={canvasRef}
          className="h-full w-full pointer-events-none select-none"
          aria-hidden="true"
        />
      </button>

      <p className="mt-2 text-sm font-medium text-[#C5CCD8] tracking-wide">
        {phase === 'wake-listening' ? `Say "${wakePhrase}"` : palette.label}
      </p>
    </div>
  );
}
