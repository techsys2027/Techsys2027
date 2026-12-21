import { AnimatePresence, motion } from 'framer-motion';
import { Radio, CheckCircle2, Clock } from 'lucide-react';
import { useCountdown } from '../hooks/useCountdown';
import { TiltCard3D } from './TiltCard3D';

interface CountdownHUDProps {
  targetIso: string;
  endIso: string;
  label?: string;
  liveText?: string;
  completedText?: string;
  compact?: boolean;
}

function pad(n: number) {
  return String(n).padStart(2, '0');
}

function DigitBlock({
  value,
  unit,
  accent,
  compact,
}: {
  value: string;
  unit: string;
  accent: string;
  compact?: boolean;
}) {
  return (
    <div className="group scene-3d relative flex flex-col items-center">
      <TiltCard3D
        maxTilt={11}
        glareColor={`${accent}33`}
        className={`glass-panel hud-corners relative flex w-full flex-col items-center justify-center overflow-hidden rounded-xl border border-white/15 transition-all duration-300 group-hover:border-[#10E86B]/55 ${
          compact
            ? 'h-20 sm:h-24 sm:w-[92px]'
            : 'h-[86px] sm:h-[126px] sm:w-[132px] md:h-[144px] md:w-[154px]'
        }`}
        style={{
          boxShadow: `inset 0 1px 0 rgba(255,255,255,0.16), 0 0 42px -14px ${accent}, 0 26px 52px -18px rgba(0,0,0,0.96)`,
        }}
      >
        {/* Top subtle color edge */}
        <div
          className="absolute inset-x-0 top-0 h-[2px]"
          style={{
            background: `linear-gradient(90deg, transparent, ${accent}, transparent)`,
          }}
        />
        {/* Mid HUD divider line */}
        <div className="pointer-events-none absolute inset-x-2 top-1/2 h-[1px] bg-white/[0.06]" />
        {/* Light sweep */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="animate-sweep absolute inset-y-0 w-10 bg-gradient-to-r from-transparent via-white/[0.06] to-transparent" />
        </div>

        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={value}
            initial={{ y: -22, opacity: 0, filter: 'blur(6px)' }}
            animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
            exit={{ y: 22, opacity: 0, filter: 'blur(6px)' }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className={`font-display relative z-10 font-black tabular-nums leading-none tracking-tight text-white ${
              compact
                ? 'text-2xl sm:text-4xl'
                : 'text-3xl sm:text-5xl md:text-6xl'
            }`}
            style={{
              transform: 'translateZ(24px)',
              textShadow: `0 2px 0 rgba(0,0,0,0.85), 0 0 24px ${accent}99, 0 0 46px ${accent}44`,
            }}
          >
            {value}
          </motion.span>
        </AnimatePresence>
      </TiltCard3D>

      <span
        className="font-mono-tech mt-2.5 text-[9px] font-semibold uppercase tracking-[0.26em] sm:text-[11px]"
        style={{ color: accent }}
      >
        {unit}
      </span>
    </div>
  );
}

function Separator() {
  return (
    <div
      className="hidden flex-col items-center justify-center gap-2 pb-6 sm:flex sm:gap-3"
      aria-hidden="true"
    >
      <span
        className="h-1.5 w-1.5 rounded-full animate-pulse sm:h-2 sm:w-2"
        style={{
          background: 'var(--neon-blue)',
          boxShadow: '0 0 12px var(--neon-blue)',
        }}
      />
      <span
        className="h-1.5 w-1.5 rounded-full animate-pulse sm:h-2 sm:w-2"
        style={{
          background: 'var(--electric-pink)',
          boxShadow: '0 0 12px var(--electric-pink)',
          animationDelay: '0.4s',
        }}
      />
    </div>
  );
}

export function CountdownHUD({
  targetIso,
  endIso,
  label,
  liveText = 'EVENT IS LIVE',
  completedText = 'EVENT COMPLETED',
  compact = false,
}: CountdownHUDProps) {
  const snap = useCountdown(targetIso, endIso);

  return (
    <div className="relative mx-auto w-full max-w-4xl">
      {/* Top HUD status bar */}
      <div className="mb-4 flex flex-wrap items-center justify-center gap-2.5 text-center sm:mb-5">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1 font-mono-tech text-[10px] font-medium uppercase tracking-[0.2em] text-[#b9c2d6] backdrop-blur-md sm:text-[11px]">
          {snap.phase === 'live' ? (
            <>
              <Radio className="h-3.5 w-3.5 animate-pulse text-[#C9A44C]" />
              LIVE BROADCAST • ASIA/KOLKATA
            </>
          ) : snap.phase === 'completed' ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5 text-[#10E86B]" />
              ARCHIVE STATUS • ASIA/KOLKATA
            </>
          ) : (
            <>
              <Clock className="h-3.5 w-3.5 text-[#10E86B]" />
              {label || 'COUNTDOWN TO INAUGURATION'}
            </>
          )}
        </span>
      </div>

      {/* Main countdown display */}
      {snap.phase === 'live' ? (
        <motion.div
          initial={{ scale: 0.96, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="glass-panel neon-border-pink hud-corners relative overflow-hidden rounded-2xl px-6 py-10 text-center sm:py-12"
        >
          <div className="inline-flex items-center gap-3 rounded-full border border-[#C9A44C]/40 bg-[#C9A44C]/15 px-4 py-1.5 font-mono-tech text-xs uppercase tracking-[0.25em] text-[#C9A44C]">
            <span className="h-2 w-2 rounded-full bg-[#C9A44C] animate-ping" />
            Transmission Active
          </div>
          <div
            className="font-display mt-4 text-4xl font-black tracking-[0.12em] text-white sm:text-6xl"
            style={{
              textShadow: '0 0 36px var(--electric-pink), 0 0 70px rgba(201,164,76,0.45)',
            }}
          >
            {liveText}
          </div>
          <p className="mt-3 font-mono-tech text-xs uppercase tracking-[0.2em] text-[#9aa3b8]">
            Rajapalayam Rajus' College • Main Symposium In Progress
          </p>
        </motion.div>
      ) : snap.phase === 'completed' ? (
        <motion.div
          initial={{ scale: 0.96, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="glass-panel neon-border-blue hud-corners relative overflow-hidden rounded-2xl px-6 py-10 text-center sm:py-12"
        >
          <div
            className="font-display text-3xl font-black tracking-[0.14em] text-neon-gradient sm:text-5xl md:text-6xl"
          >
            {completedText}
          </div>
          <p className="mt-3 font-mono-tech text-xs uppercase tracking-[0.2em] text-[#9aa3b8]">
            Thank you for entering the future at TECHSYS'27
          </p>
        </motion.div>
      ) : (
        <div className="relative">
          <div className="grid grid-cols-2 gap-3 px-1 sm:flex sm:items-center sm:justify-center sm:gap-4 md:gap-5">
            <DigitBlock
              value={pad(snap.days)}
              unit="DAYS"
              accent="var(--neon-blue)"
              compact={compact}
            />
            <Separator />
            <DigitBlock
              value={pad(snap.hours)}
              unit="HOURS"
              accent="var(--purple-accent)"
              compact={compact}
            />
            <Separator />
            <DigitBlock
              value={pad(snap.minutes)}
              unit="MINUTES"
              accent="var(--neon-blue)"
              compact={compact}
            />
            <Separator />
            <DigitBlock
              value={pad(snap.seconds)}
              unit="SECONDS"
              accent="var(--electric-pink)"
              compact={compact}
            />
          </div>

          {/* Bottom thin HUD progress & IST readout */}
          <div className="mx-auto mt-5 flex max-w-2xl flex-wrap items-center justify-center gap-2 px-2 sm:flex-nowrap sm:gap-3">
            <span className="font-mono-tech hidden text-[10px] tracking-[0.22em] text-[#98a69e] sm:inline">
              T-MINUS
            </span>
            <div className="h-[2px] w-full flex-1 overflow-hidden rounded-full bg-white/10 sm:w-auto">
              <div
                className="h-full transition-all duration-1000"
                style={{
                  width: `${snap.progressPercent}%`,
                  background:
                    'linear-gradient(90deg, var(--neon-blue), var(--purple-accent), var(--electric-pink))',
                }}
              />
            </div>
            <span className="font-mono-tech text-[10px] tracking-[0.14em] text-[#9aa3b8] sm:tracking-[0.18em]">
              {snap.formattedTargetIst}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
