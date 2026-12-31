import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { SITE_LOGO_URL } from '../lib/logos';

interface CinematicIntroProps {
  title: string;
  tagline: string;
  subtitle: string;
  onComplete: () => void;
}

export function CinematicIntro({
  title,
  tagline,
  subtitle,
  onComplete,
}: CinematicIntroProps) {
  const [step, setStep] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const start = performance.now();
    const totalMs = 2500;

    let rafId = 0;
    const rafLoop = () => {
      const elapsed = performance.now() - start;
      const pct = Math.min(100, (elapsed / totalMs) * 100);
      setProgress(pct);
      if (elapsed < totalMs) {
        rafId = requestAnimationFrame(rafLoop);
      }
    };
    rafId = requestAnimationFrame(rafLoop);

    const t1 = window.setTimeout(() => setStep(1), 450);
    const t2 = window.setTimeout(() => setStep(2), 1150);
    const t3 = window.setTimeout(() => setStep(3), 1850);
    const t4 = window.setTimeout(() => onComplete(), totalMs);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [onComplete]);

  return (
    <AnimatePresence>
      <motion.div
        key="cinematic-intro"
        initial={{ opacity: 1 }}
        exit={{ opacity: 0, scale: 1.04 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="fixed inset-0 z-[200] flex flex-col items-center justify-center overflow-hidden bg-black"
      >
        {/* Dramatic Atmospheric Emerald Smoke Bloom */}
        <motion.div
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: [0, 0.9, 0.65], scale: [0.5, 1.15, 1.05] }}
          transition={{ duration: 2.2, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-none absolute h-[460px] w-[460px] rounded-full sm:h-[680px] sm:w-[680px]"
          style={{
            background:
              'radial-gradient(circle, rgba(16,232,107,0.34) 0%, rgba(11,138,66,0.22) 32%, rgba(4,24,13,0.12) 56%, transparent 74%)',
            filter: 'blur(34px)',
          }}
        />

        {/* Animated Converging Doomsday Crest / Portal Graphics (SVG) */}
        <svg
          className="pointer-events-none absolute h-[280px] w-[280px] opacity-80 sm:h-[440px] sm:w-[440px]"
          viewBox="0 0 400 400"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="doomRingGrad" x1="0" y1="0" x2="400" y2="400">
              <stop offset="0%" stopColor="#10E86B" stopOpacity="0.95" />
              <stop offset="50%" stopColor="#D7E2DC" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#C9A44C" stopOpacity="0.85" />
            </linearGradient>
          </defs>

          {/* Outer rotating hex rune crest */}
          <motion.polygon
            points="200,26 351,113 351,287 200,374 49,287 49,113"
            stroke="url(#doomRingGrad)"
            strokeWidth="1.6"
            initial={{ pathLength: 0, rotate: -35, opacity: 0 }}
            animate={{ pathLength: 1, rotate: 0, opacity: 0.7 }}
            transition={{ duration: 1.35, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: '200px 200px' }}
          />

          {/* Inner counter-rotating arc ring */}
          <motion.circle
            cx="200"
            cy="200"
            r="146"
            stroke="#10E86B"
            strokeWidth="1.2"
            strokeDasharray="60 28 18 22"
            initial={{ rotate: 45, opacity: 0, scale: 1.2 }}
            animate={{ rotate: -25, opacity: 0.55, scale: 1 }}
            transition={{ duration: 1.9, ease: [0.16, 1, 0.3, 1] }}
            style={{ transformOrigin: '200px 200px' }}
          />

          {/* Tight metallic inner ring */}
          <motion.circle
            cx="200"
            cy="200"
            r="122"
            stroke="#C9A44C"
            strokeWidth="0.9"
            strokeOpacity="0.5"
            strokeDasharray="10 18"
            initial={{ rotate: -30, opacity: 0 }}
            animate={{ rotate: 30, opacity: 0.5 }}
            transition={{ duration: 2.2, ease: 'easeOut' }}
            style={{ transformOrigin: '200px 200px' }}
          />

          {/* Vertical cross hair axes */}
          <motion.line
            x1="200"
            y1="10"
            x2="200"
            y2="390"
            stroke="#10E86B"
            strokeWidth="0.6"
            strokeOpacity="0.35"
            initial={{ scaleY: 0 }}
            animate={{ scaleY: 1 }}
            transition={{ duration: 0.85, ease: 'easeOut' }}
            style={{ transformOrigin: '200px 200px' }}
          />
          <motion.line
            x1="10"
            y1="200"
            x2="390"
            y2="200"
            stroke="#10E86B"
            strokeWidth="0.6"
            strokeOpacity="0.35"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.85, ease: 'easeOut' }}
            style={{ transformOrigin: '200px 200px' }}
          />
        </svg>

        {/* Horizontal Anamorphic Emerald Flash Sweep */}
        <motion.div
          initial={{ x: '-110%', opacity: 0 }}
          animate={{ x: '110%', opacity: [0, 1, 0.85, 0] }}
          transition={{ duration: 1.9, ease: 'easeInOut' }}
          className="pointer-events-none absolute top-1/2 h-[2px] w-full -translate-y-1/2"
          style={{
            background:
              'linear-gradient(90deg, transparent, var(--purple-accent), var(--neon-blue), #ffffff, var(--electric-pink), transparent)',
            boxShadow: '0 0 36px var(--neon-blue)',
          }}
        />

        {/* Forged Doomsday Title Emblem Reveal */}
        <div className="relative z-10 flex flex-col items-center px-5 text-center">
          <motion.img
            src={SITE_LOGO_URL}
            alt="TECHSYS'27 logo"
            initial={{ opacity: 0, scale: 0.72 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
            className="mb-4 h-16 w-16 rounded-2xl border border-white/15 bg-black/75 object-contain p-1.5 shadow-[0_0_32px_-8px_rgba(16,232,107,0.55)] sm:h-20 sm:w-20"
          />
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: step >= 0 ? 1 : 0, y: 0 }}
            transition={{ duration: 0.65 }}
            className="mb-4 inline-flex max-w-full items-center justify-center gap-2.5 font-mono-tech text-[9px] font-semibold uppercase tracking-[0.16em] text-[#b9c6bf] sm:gap-4 sm:text-xs sm:tracking-[0.24em]"
          >
            <span className="hidden h-[1px] w-8 bg-[#10E86B]/75 sm:block sm:w-10" />
            <span>DEPARTMENT OF COMPUTER SCIENCE ( UG &amp; PG ) PRESENTS</span>
            <span className="hidden h-[1px] w-8 bg-[#10E86B]/75 sm:block sm:w-10" />
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, scale: 1.32, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
            className="font-doomsday title-3d-metal select-none text-center font-black leading-none"
            style={{
              fontSize: 'clamp(2.35rem, 11.5vw, 6.2rem)',
            }}
          >
            <span className="doomsday-title-metal">{title}</span>
          </motion.h1>

          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: step >= 1 ? 1 : 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="my-5 h-[1px] w-44 origin-center sm:w-80"
            style={{
              background:
                'linear-gradient(90deg, transparent, var(--neon-blue), var(--electric-pink), transparent)',
            }}
          />

          {tagline && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={step >= 1 ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
              transition={{ duration: 0.6 }}
              className="font-doomsday mb-3 text-xs font-bold uppercase tracking-[0.36em] sm:text-base"
              style={{ color: 'var(--neon-blue)' }}
            >
              {tagline}
            </motion.div>
          )}

          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={step >= 2 ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
            transition={{ duration: 0.55 }}
            className="font-doomsday font-bold uppercase tracking-[0.18em] text-[#f0f5f2] sm:tracking-[0.22em]"
            style={{
              fontSize: 'clamp(0.85rem, 2.2vw, 1.35rem)',
              textShadow: '0 2px 18px rgba(0,0,0,0.95)',
            }}
          >
            {subtitle}
          </motion.p>
        </div>

        {/* Bottom loading bar */}
        <div className="absolute bottom-8 left-0 right-0 flex flex-col items-center gap-3 px-6 sm:bottom-10">
          <div className="h-[2px] w-48 overflow-hidden rounded-full bg-white/10 sm:w-72">
            <div
              className="h-full transition-all duration-75"
              style={{
                width: `${progress}%`,
                background:
                  'linear-gradient(90deg, var(--purple-accent), var(--neon-blue), var(--electric-pink))',
                boxShadow: '0 0 12px var(--neon-blue)',
              }}
            />
          </div>
          <div className="flex items-center gap-5">
            <span className="font-mono-tech text-[10px] tracking-[0.22em] text-[#98a69e]">
              {step >= 3 ? 'OPENING' : `${Math.round(progress)}%`}
            </span>
            <button
              type="button"
              onClick={onComplete}
              data-cursor="SKIP"
              className="font-mono-tech text-[10px] uppercase tracking-[0.24em] text-white/60 underline-offset-4 transition hover:text-[#10E86B] hover:underline"
            >
              Skip →
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
