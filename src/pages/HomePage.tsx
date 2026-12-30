import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  Film,
  Globe,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Ticket,
  Upload,
  Users,
  Utensils,
} from 'lucide-react';
import type { EventItem, PublicSiteResponse, ScheduleItem } from '../types';
import { apiRequest } from '../lib/api';
import { applyThemeVariables } from '../lib/theme';
import { getEventIcon } from '../lib/icons';
import { getEventLogoUrl } from '../lib/logos';
import {
  INITIAL_SITE_SNAPSHOT,
  readCachedSite,
  writeCachedSite,
} from '../lib/siteCache';
import { CinematicIntro } from '../components/CinematicIntro';
import { CountdownHUD } from '../components/CountdownHUD';
import { EventModal } from '../components/EventModal';
import { Footer } from '../components/Footer';
import { AuraFrame3D } from '../components/AuraFrame3D';
import { MagneticButton } from '../components/MagneticButton';
import { Navbar } from '../components/Navbar';
import { ParticleField } from '../components/ParticleField';
import { ReelsUploadModal } from '../components/ReelsUploadModal';
import { RegistrationModal } from '../components/RegistrationModal';
import { TiltCard3D } from '../components/TiltCard3D';
import { useToast } from '../components/Toast';

gsap.registerPlugin(ScrollTrigger);

const INTRO_SESSION_KEY = 'techsys27_intro_seen';

export function HomePage() {
  const [searchParams] = useSearchParams();
  const isPreviewRequest = searchParams.get('preview') === 'draft';
  const { push } = useToast();

  const initialSnapshot = useMemo<PublicSiteResponse | null>(() => {
    if (isPreviewRequest) return null;
    return readCachedSite() || INITIAL_SITE_SNAPSHOT;
  }, [isPreviewRequest]);

  const [data, setData] = useState<PublicSiteResponse | null>(initialSnapshot);
  const [loading, setLoading] = useState<boolean>(isPreviewRequest);
  const [error, setError] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [reelsOpen, setReelsOpen] = useState(false);
  const [preselectedEvent, setPreselectedEvent] = useState<string | undefined>(undefined);
  const [scheduleFilter, setScheduleFilter] = useState<'all' | 'event' | 'ceremony' | 'break'>('all');
  // Start the full-length intro animation immediately without waiting for network round-trip
  const [showIntro, setShowIntro] = useState<boolean>(
    !isPreviewRequest && Boolean(initialSnapshot?.siteConfig.brand.introEnabled ?? true)
  );

  const pageRef = useRef<HTMLDivElement>(null);

  const loadSite = useCallback(async () => {
    try {
      setError(null);
      const url = isPreviewRequest
        ? '/api/public/site?preview=draft'
        : '/api/public/site';
      const res = await apiRequest<PublicSiteResponse>(url);
      if (!res?.siteConfig?.theme || !res?.siteConfig?.brand) {
        throw new Error('Invalid site data received from API server.');
      }
      setData(res);
      applyThemeVariables(res.siteConfig.theme);
      document.title = res.siteConfig.brand.tagline
        ? `${res.siteConfig.brand.title} — ${res.siteConfig.brand.tagline} | ${res.siteConfig.brand.college}`
        : `${res.siteConfig.brand.title} | ${res.siteConfig.brand.college}`;

      if (!isPreviewRequest) {
        writeCachedSite(res);
        if (!res.siteConfig.brand.introEnabled) {
          setShowIntro(false);
        }
      }
    } catch (err: any) {
      const message = err?.message || 'Unable to load latest event data.';
      if (isPreviewRequest) {
        setError(message);
      } else {
        push(message, 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [isPreviewRequest, push]);

  useEffect(() => {
    if (initialSnapshot?.siteConfig?.theme) {
      applyThemeVariables(initialSnapshot.siteConfig.theme);
    }
    loadSite();
  }, [loadSite, initialSnapshot]);

  // GSAP scroll reveals after data renders
  useEffect(() => {
    if (!data || !pageRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.reveal-section').forEach((el) => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 36 },
          {
            opacity: 1,
            y: 0,
            duration: 0.85,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 86%',
              once: true,
            },
          }
        );
      });

      gsap.fromTo(
        '.event-card-item',
        { opacity: 0, y: 32, scale: 0.97 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.65,
          stagger: 0.07,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: '#events-grid',
            start: 'top 85%',
            once: true,
          },
        }
      );

      gsap.fromTo(
        '.timeline-row',
        { opacity: 0, x: -24 },
        {
          opacity: 1,
          x: 0,
          duration: 0.55,
          stagger: 0.05,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: '#schedule-timeline',
            start: 'top 85%',
            once: true,
          },
        }
      );
    }, pageRef);

    return () => ctx.revert();
  }, [data]);

  const handleIntroComplete = useCallback(() => {
    sessionStorage.setItem(INTRO_SESSION_KEY, '1');
    setShowIntro(false);
  }, []);

  const handleReplayIntro = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setShowIntro(true);
  }, []);

  const copyText = (text: string, label: string) => {
    navigator.clipboard
      ?.writeText(text)
      .then(() => push(`${label} copied to clipboard`, 'success'))
      .catch(() => push(`Could not copy ${label}`, 'error'));
  };

  const filteredSchedule = useMemo<ScheduleItem[]>(() => {
    if (!data) return [];
    if (scheduleFilter === 'all') return data.schedule;
    return data.schedule.filter((item) => item.session_type === scheduleFilter);
  }, [data, scheduleFilter]);

  const handleJumpToEvent = (slug?: string | null) => {
    if (!slug || !data) return;
    const found = data.events.find((e) => e.slug === slug);
    if (found) setSelectedEvent(found);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-black text-white">
        <div className="relative h-14 w-14">
          <div className="absolute inset-0 rounded-full border-2 border-[#10E86B]/20" />
          <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-[#10E86B] border-r-[#C9A44C]" />
        </div>
        <p className="font-mono-tech mt-5 text-[11px] uppercase tracking-[0.28em] text-[#9aa3b8]">
          Loading TECHSYS'27
        </p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-black px-6 text-center text-white">
        <h1 className="font-display text-3xl font-bold text-neon-gradient">
          CONNECTION OFFLINE
        </h1>
        <p className="mt-3 max-w-md text-sm text-[#9aa3b8]">
          {error || 'Unable to reach the TECHSYS\'27 API server.'}
        </p>
        <button
          type="button"
          onClick={loadSite}
          className="mt-6 rounded-xl border border-[#10E86B]/40 bg-[#10E86B]/10 px-5 py-2.5 font-mono-tech text-xs uppercase tracking-[0.2em] text-[#10E86B] transition hover:bg-[#10E86B]/20"
        >
          Retry Connection
        </button>
      </div>
    );
  }

  const { siteConfig: cfg, events, isPreview } = data;
  const bgStyleClass =
    cfg.theme.backgroundStyle === 'minimal'
      ? ''
      : cfg.theme.backgroundStyle === 'cyber-mesh'
      ? 'bg-cyber-mesh'
      : 'bg-cyber-grid';

  return (
    <div
      ref={pageRef}
      className="relative min-h-screen overflow-x-clip bg-black text-[var(--text-primary)]"
    >
      {/* Cinematic Intro Overlay */}
      <AnimatePresence>
        {showIntro && (
          <CinematicIntro
            title={cfg.brand.title}
            tagline={cfg.brand.tagline}
            subtitle={cfg.brand.introSubtitle || cfg.brand.college}
            onComplete={handleIntroComplete}
          />
        )}
      </AnimatePresence>

      {/* Draft Preview Banner */}
      {isPreview && (
        <div className="fixed bottom-4 left-1/2 z-[150] flex -translate-x-1/2 items-center gap-3 rounded-full border border-[#C9A44C]/50 bg-[#050b07]/95 px-5 py-2.5 text-xs text-white shadow-[0_0_30px_rgba(201,164,76,0.35)] backdrop-blur-xl">
          <Eye className="h-4 w-4 text-[#C9A44C]" />
          <span className="font-mono-tech uppercase tracking-[0.16em]">
            Draft Preview Mode
          </span>
          <Link
            to="/admin"
            className="rounded-full bg-[#C9A44C]/20 px-3 py-1 font-semibold text-[#C9A44C] transition hover:bg-[#C9A44C]/35"
          >
            Back to CMS
          </Link>
        </div>
      )}

      {/* Full-Viewport Pure Black + Volumetric 3D Smoke Aura (No Grid Lines) */}
      <AuraFrame3D
        neonBlue={cfg.theme.neonBlue}
        electricPink={cfg.theme.electricPink}
        purpleAccent={cfg.theme.purpleAccent}
        enabled={cfg.theme.enable3D}
      />
      <div
        className="pointer-events-none fixed inset-0 z-[1]"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, transparent 45%, rgba(0, 0, 0, 0.72) 100%)',
        }}
      />
      <div className="film-grain fixed inset-0 z-[2] hidden md:block" aria-hidden="true" />
      <ParticleField enabled={cfg.theme.enableParticles} />

      <Navbar
        config={cfg}
        onOpenRegister={() => {
          setPreselectedEvent(undefined);
          setRegisterOpen(true);
        }}
      />

      <main className="relative z-10">
        {/* ═══════════════════════════════════════════════════
            HERO SECTION
        ═══════════════════════════════════════════════════ */}
        <section
          id="home"
          className="relative flex min-h-[100svh] flex-col items-center justify-center overflow-hidden px-4 pb-16 pt-28 sm:px-6 lg:px-8"
        >
          {/* Optional admin hero banner */}
          {cfg.brand.heroBannerUrl && (
            <div className="pointer-events-none absolute inset-0 z-0">
              <img
                src={cfg.brand.heroBannerUrl}
                alt=""
                className="h-full w-full object-cover opacity-18"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/55 to-black" />
            </div>
          )}

          <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-col items-center text-center">
            {/* TOP: Classy Large College Name + Slightly Smaller Department Name */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7 }}
              className="mb-4 flex flex-col items-center gap-1.5 px-2 text-center sm:mb-5"
            >
              <p
                className="font-doomsday font-bold tracking-[0.11em] text-[#f2f6f3] sm:tracking-[0.15em]"
                style={{
                  fontSize: 'clamp(1.12rem, 2.9vw, 2.05rem)',
                  textShadow: '0 3px 20px rgba(0,0,0,0.95), 0 0 32px rgba(201,164,76,0.22)',
                }}
              >
                {cfg.brand.college}
              </p>
              <p
                className="font-doomsday font-semibold tracking-[0.16em] text-[#c2d0c8] sm:tracking-[0.2em]"
                style={{
                  fontSize: 'clamp(0.8rem, 1.8vw, 1.25rem)',
                  textShadow: '0 2px 14px rgba(0,0,0,0.95)',
                }}
              >
                {cfg.brand.department}
              </p>
            </motion.div>

            {/* Event Type & Date Badge */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.08 }}
              className="mb-6 inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-4 py-1.5 backdrop-blur-md"
            >
              <span
                className="h-2 w-2 rounded-full animate-pulse"
                style={{
                  background: 'var(--neon-blue)',
                  boxShadow: '0 0 10px var(--neon-blue)',
                }}
              />
              <span className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.24em] text-[#dce4f5] sm:text-[11px]">
                {cfg.brand.heroBadge || cfg.brand.eventType}
              </span>
              <span className="text-white/25">•</span>
              <span
                className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.22em] sm:text-[11px]"
                style={{ color: 'var(--electric-pink)' }}
              >
                {cfg.brand.eventDateLabel}
              </span>
            </motion.div>

            {/* CENTERPIECE: Giant Forged 3D Doomsday TECHSYS'27 Emblem */}
            <motion.h1
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.85, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
              className="font-doomsday title-3d-metal break-words font-black leading-[1.02]"
              style={{
                fontSize: 'clamp(2.4rem, 10.6vw, 6.8rem)',
              }}
            >
              <span className="doomsday-title-metal">{cfg.brand.title}</span>
            </motion.h1>

            {/* Anamorphic cinema divider line */}
            <motion.div
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 0.9, delay: 0.2 }}
              className="my-5 h-[1px] w-48 origin-center sm:w-80"
              style={{
                background:
                  'linear-gradient(90deg, transparent, var(--neon-blue), #ffffff, var(--electric-pink), transparent)',
                boxShadow: '0 0 22px var(--neon-blue)',
              }}
            />

            {/* Optional tagline (hidden completely when empty) */}
            {cfg.brand.tagline && (
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.22 }}
                className="mb-3 flex items-center gap-4"
              >
                <span className="hidden h-[1px] w-12 bg-gradient-to-r from-transparent to-[#10E86B]/70 sm:block" />
                <p
                  className="font-display text-xs font-bold uppercase tracking-[0.38em] sm:text-base md:text-lg"
                  style={{ color: 'var(--neon-blue)' }}
                >
                  {cfg.brand.tagline}
                </p>
                <span className="hidden h-[1px] w-12 bg-gradient-to-l from-transparent to-[#C9A44C]/70 sm:block" />
              </motion.div>
            )}

            {/* DOOMSDAY-STYLE COUNTDOWN HUD */}
            <motion.div
              initial={{ opacity: 0, y: 26 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.85, delay: 0.42 }}
              className="mt-10 w-full sm:mt-12"
            >
              <CountdownHUD
                targetIso={cfg.countdown.targetIso}
                endIso={cfg.countdown.endIso}
                label={cfg.countdown.label}
                liveText={cfg.countdown.liveText}
                completedText={cfg.countdown.completedText}
              />
            </motion.div>

            {/* CTA Buttons with Magnetic Hover */}
            <motion.div
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.54 }}
              className="mt-10 flex flex-wrap items-center justify-center gap-4"
            >
              <MagneticButton
                onClick={() => {
                  setPreselectedEvent(undefined);
                  setRegisterOpen(true);
                }}
                cursorLabel="JOIN"
                className="group relative overflow-hidden rounded-2xl px-8 py-4 font-display text-xs font-bold uppercase tracking-[0.18em] text-black transition hover:brightness-110 sm:text-sm"
                style={{
                  background:
                    'linear-gradient(120deg, var(--neon-blue), #4ade80, var(--electric-pink))',
                  boxShadow:
                    '0 0 38px -8px var(--neon-blue), 0 0 28px -10px var(--electric-pink)',
                }}
              >
                <span className="relative z-10 inline-flex items-center gap-2">
                  {cfg.registration.ctaLabel || 'Register Now'}
                  <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
              </MagneticButton>

              <MagneticButton
                href="#events"
                cursorLabel="EXPLORE"
                className="glass-panel rounded-2xl border border-white/15 px-8 py-4 font-display text-xs font-bold uppercase tracking-[0.18em] text-white transition hover:border-[#10E86B]/55 hover:bg-white/[0.08] sm:text-sm"
              >
                <span className="inline-flex items-center gap-2">
                  Explore Events
                  <ArrowRight className="h-4 w-4 text-[#10E86B]" />
                </span>
              </MagneticButton>
            </motion.div>

            {/* Glowing Upload Reel CTA (Online Event - Fantasy Story) */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.75, delay: 0.66 }}
              className="mt-6 mb-10 flex justify-center sm:mt-7 sm:mb-12"
            >
              <button
                type="button"
                onClick={() => setReelsOpen(true)}
                data-cursor="UPLOAD"
                className="group relative inline-flex items-center gap-3 overflow-hidden rounded-full border border-[#10E86B]/65 bg-[#04120a]/85 px-6 py-3 backdrop-blur-md transition duration-300 hover:scale-[1.03] hover:border-[#10E86B] hover:bg-[#062011]/95 sm:px-7 sm:py-3.5"
                style={{
                  boxShadow:
                    '0 0 28px -4px rgba(16, 232, 107, 0.65), 0 0 56px -14px rgba(16, 232, 107, 0.45), inset 0 1px 0 rgba(140, 255, 185, 0.35)',
                }}
              >
                <span
                  aria-hidden
                  className="pointer-events-none absolute -inset-1 rounded-full opacity-40 blur-md transition-opacity duration-300 group-hover:opacity-75"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent, rgba(16,232,107,0.55), rgba(201,164,76,0.35), transparent)',
                  }}
                />
                <span
                  className="relative z-10 flex h-8 w-8 items-center justify-center rounded-full border border-[#10E86B]/70 bg-[#10E86B]/20 text-[#10E86B] transition group-hover:bg-[#10E86B] group-hover:text-black"
                  style={{
                    boxShadow: '0 0 18px rgba(16, 232, 107, 0.85)',
                  }}
                >
                  <Film className="h-4 w-4 animate-pulse" />
                </span>
                <span className="relative z-10 flex flex-col items-start text-left leading-tight">
                  <span className="font-mono-tech text-[9px] font-semibold uppercase tracking-[0.22em] text-[#7dffad]">
                    Online Event • Fantasy Story
                  </span>
                  <span className="font-display text-xs font-bold uppercase tracking-[0.16em] text-white sm:text-sm">
                    Upload Reel (MP4)
                  </span>
                </span>
                <Upload className="relative z-10 ml-1 h-4 w-4 text-[#10E86B] transition-transform duration-300 group-hover:-translate-y-0.5" />
              </button>
            </motion.div>
          </div>

          {/* Animated Scroll Indicator */}
          <motion.a
            href="#about"
            aria-label="Scroll to About TECHSYS"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1 }}
            className="absolute bottom-6 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-2 text-white/50 transition hover:text-[#10E86B]"
          >
            <span className="font-mono-tech text-[9px] uppercase tracking-[0.28em]">
              Scroll
            </span>
            <motion.div
              animate={{ y: [0, 6, 0] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            >
              <ArrowDown className="h-4 w-4" />
            </motion.div>
          </motion.a>
        </section>

        {/* ═══════════════════════════════════════════════════
            ABOUT TECHSYS
        ═══════════════════════════════════════════════════ */}
        <section id="about" className="reveal-section relative py-24 sm:py-32">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid items-center gap-12 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <div className="mb-4 inline-flex items-center gap-2 font-mono-tech text-xs uppercase tracking-[0.26em] text-[#10E86B]">
                  <span className="h-[1px] w-8 bg-[#10E86B]" />
                  01 / Overview
                </div>
                <h2 className="font-display text-3xl font-black tracking-[0.06em] text-white sm:text-5xl">
                  {cfg.about.heading}
                </h2>
                <p className="mt-6 text-xl font-medium leading-relaxed text-white/95 sm:text-2xl">
                  {cfg.about.statement}
                </p>
                {cfg.about.secondaryText && (
                  <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#9aa3b8]">
                    {cfg.about.secondaryText}
                  </p>
                )}

                <div className="mt-9 grid gap-3 sm:grid-cols-3 xl:gap-4">
                  {(cfg.about.highlights || []).map((item, i) => (
                    <TiltCard3D
                      key={i}
                      maxTilt={8}
                      className="glass-panel min-w-0 rounded-2xl border border-white/10 p-4 transition hover:border-[#10E86B]/45 xl:p-5"
                    >
                      <div className="font-mono-tech text-[10px] uppercase tracking-[0.22em] text-[#9aa3b8]">
                        {item.label}
                      </div>
                      <div
                        className="font-display mt-2 pr-1 font-extrabold leading-tight tracking-normal text-neon-gradient"
                        style={{ fontSize: 'clamp(0.76rem, 1.15vw, 1.02rem)' }}
                      >
                        {item.value}
                      </div>
                    </TiltCard3D>
                  ))}
                </div>
              </div>

              {/* Futuristic 3D visual panel / optional uploaded graphic */}
              <div className="scene-3d lg:col-span-5">
                <TiltCard3D
                  maxTilt={6}
                  className="glass-panel hud-corners relative overflow-hidden rounded-3xl border border-white/12 p-6 sm:p-8"
                >
                  {cfg.about.bannerUrl ? (
                    <div className="overflow-hidden rounded-2xl border border-white/10">
                      <img
                        src={cfg.about.bannerUrl}
                        alt="TECHSYS'27 showcase"
                        className="aspect-[4/3] w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div className="relative flex aspect-[4/3] flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#040705] p-6">
                      <div className="bg-cyber-mesh absolute inset-0 opacity-90" />
                      <div className="scanline-overlay absolute inset-0 opacity-35" />

                      <div className="relative z-10 flex items-center justify-between">
                        <span className="font-mono-tech text-[10px] uppercase tracking-[0.24em] text-[#10E86B]">
                          Number of Events
                        </span>
                        <Sparkles className="h-4 w-4 text-[#C9A44C]" />
                      </div>

                      <div className="relative z-10 my-auto flex flex-col items-center justify-center text-center">
                        <div className="font-display text-6xl font-black tracking-[0.12em] text-neon-gradient sm:text-7xl">
                          {events.filter((e) => e.slug !== 'valedictory').length}
                        </div>
                        <div className="font-mono-tech mt-2 text-xs uppercase tracking-[0.28em] text-white/80">
                          Curated Arena Events
                        </div>
                      </div>

                      <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-4 font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#9aa3b8]">
                        <span>Fee: {cfg.registration.fee}</span>
                        <span className="text-[#10E86B]">Certificates For All</span>
                      </div>
                    </div>
                  )}

                  <div className="mt-5 flex items-center justify-between text-xs text-[#9aa3b8]">
                    <span className="inline-flex items-center gap-2">
                      <Calendar className="h-3.5 w-3.5 text-[#10E86B]" />
                      {cfg.brand.eventDateLabel}
                    </span>
                    <span className="inline-flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 text-[#C9A44C]" />
                      Rajapalayam
                    </span>
                  </div>
                </TiltCard3D>
              </div>
            </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════
            EVENTS SHOWCASE (ALL 8 COMPETITIVE EVENTS + VALEDICTORY)
        ═══════════════════════════════════════════════════ */}
        <section id="events" className="reveal-section relative py-24 sm:py-32">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div>
                <div className="mb-4 inline-flex items-center gap-2 font-mono-tech text-xs uppercase tracking-[0.26em] text-[#C9A44C]">
                  <span className="h-[1px] w-8 bg-[#C9A44C]" />
                  02 / Competitions & Stages
                </div>
                <h2 className="font-display text-3xl font-black tracking-[0.06em] text-white sm:text-5xl">
                  THE <span className="text-neon-gradient">EVENTS</span>
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-[#9aa3b8]">
                Click any event module to inspect complete rules, topics, team limits, venue details, and submission requirements.
              </p>
            </div>

            <div
              id="events-grid"
              className="scene-3d mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-3"
            >
              {events.map((ev, index) => {
                const Icon = getEventIcon(ev.icon_key);
                const eventLogo = getEventLogoUrl(ev.slug, ev.title);
                const isOnlineReels =
                  ev.slug === 'fantasy-story' ||
                  String(ev.category || '').toLowerCase().includes('online');
                const accent = '#10E86B';
                const isLastOdd = events.length % 3 === 1 && index === events.length - 1;
                return (
                  <TiltCard3D
                    as="article"
                    key={ev.id}
                    id={`event-${ev.slug}`}
                    maxTilt={7}
                    glareColor="rgba(16,232,107,0.20)"
                    onClick={() => setSelectedEvent(ev)}
                    cursorLabel="VIEW"
                    className={`event-card-item group glass-panel relative flex flex-col justify-between overflow-hidden rounded-3xl border p-6 hover:border-[#10E86B]/45 sm:p-7 ${
                      isOnlineReels
                        ? 'border-[#10E86B]/55 ring-1 ring-[#10E86B]/25'
                        : 'border-white/10'
                    } ${isLastOdd ? 'md:col-span-2 lg:col-span-3' : ''}`}
                    style={{
                      boxShadow: isOnlineReels
                        ? '0 26px 70px -22px rgba(16,232,107,0.52), 0 0 32px -14px rgba(11,138,66,0.55), inset 0 1px 0 rgba(140,255,185,0.28)'
                        : '0 24px 60px -28px rgba(16,232,107,0.34), inset 0 1px 0 rgba(255,255,255,0.09)',
                    }}
                  >
                    {/* Top dynamic neon line */}
                    <div
                      className="absolute inset-x-0 top-0 h-[2px] opacity-75 transition-opacity group-hover:opacity-100"
                      style={{
                        background: isOnlineReels
                          ? 'linear-gradient(90deg, transparent, #10E86B, #C9A44C, #10E86B, transparent)'
                          : `linear-gradient(90deg, transparent, ${accent}, transparent)`,
                      }}
                    />

                    {/* Subtle corner glow */}
                    <div
                      className={`pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full blur-[65px] transition-opacity duration-500 ${
                        isOnlineReels ? 'opacity-30 group-hover:opacity-50' : 'opacity-0 group-hover:opacity-35'
                      }`}
                      style={{ background: accent }}
                    />

                    {/* Unique atmospheric backdrop for Online Reels Event (fallback only if no logo) */}
                    {isOnlineReels && !ev.banner_url && !eventLogo && (
                      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
                        <div
                          className="absolute inset-0 opacity-90"
                          style={{
                            background:
                              'radial-gradient(circle at 82% 18%, rgba(16,232,107,0.22), transparent 52%), radial-gradient(circle at 18% 85%, rgba(11,138,66,0.22), transparent 55%)',
                          }}
                        />
                        <Icon className="absolute -bottom-6 -right-6 h-44 w-44 text-[#10E86B]/[0.09] transition-transform duration-700 group-hover:scale-110 group-hover:-rotate-6" />
                      </div>
                    )}

                    {/* Full-section dimmed official event logo / admin banner */}
                    {(ev.banner_url || eventLogo) && (
                      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
                        <img
                          src={ev.banner_url || eventLogo!}
                          alt={`${ev.title} background`}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover opacity-55 transition-all duration-700 group-hover:scale-105 group-hover:opacity-70"
                        />
                        <div
                          className="absolute inset-0"
                          style={{
                            background:
                              'linear-gradient(180deg, rgba(2,5,3,0.36) 0%, rgba(2,5,3,0.48) 40%, rgba(2,5,3,0.88) 100%)',
                          }}
                        />
                        <div
                          className="absolute inset-0 opacity-28"
                          style={{
                            background:
                              'radial-gradient(circle at 85% 15%, rgba(16,232,107,0.35), transparent 55%)',
                          }}
                        />
                      </div>
                    )}

                    <div className="relative z-10">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="inline-flex items-center gap-2 rounded-full border bg-black/55 px-3 py-1 font-mono-tech text-[10px] font-semibold uppercase tracking-[0.2em] backdrop-blur-sm"
                            style={{
                              borderColor: `${accent}55`,
                              color: accent,
                            }}
                          >
                            {!eventLogo && <Icon className="h-3.5 w-3.5" />}
                            {isOnlineReels ? 'Reels Making' : ev.category}
                          </span>
                          {isOnlineReels && (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10E86B]/65 bg-[#10E86B]/18 px-2.5 py-1 font-mono-tech text-[9px] font-bold uppercase tracking-[0.18em] text-[#b4ffd0] shadow-[0_0_18px_-4px_rgba(16,232,107,0.75)]">
                              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#10E86B]" />
                              <Globe className="h-3 w-3" />
                              Online Event
                            </span>
                          )}
                        </div>
                        <span className="font-mono-tech text-[11px] font-semibold text-white/45">
                          0{index + 1}
                        </span>
                      </div>

                      <h3
                        className="font-doomsday mt-24 text-2xl font-black tracking-[0.09em] text-[#eef4f0] sm:mt-28 sm:text-3xl"
                        style={{
                          textShadow: isOnlineReels
                            ? '0 4px 18px rgba(0,0,0,0.98), 0 0 26px rgba(16,232,107,0.34)'
                            : '0 4px 18px rgba(0,0,0,0.98), 0 0 24px rgba(16,232,107,0.18)',
                        }}
                      >
                        {ev.title}
                      </h3>
                      <p
                        className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-[#e2ebe6]"
                        style={{ textShadow: '0 2px 10px rgba(0,0,0,0.95)' }}
                      >
                        {ev.description}
                      </p>

                      {((ev.topics && ev.topics.length > 0) || isOnlineReels) && (
                        <div className="mt-4 flex flex-wrap gap-1.5">
                          {ev.topics && ev.topics.length > 0 && (
                            <span
                              className="rounded-full border px-2.5 py-0.5 font-mono-tech text-[10px] uppercase tracking-[0.14em]"
                              style={{
                                borderColor: `${accent}45`,
                                color: accent,
                                backgroundColor: `${accent}12`,
                              }}
                            >
                              {ev.topics.length === 1
                                ? `Theme: ${ev.topics[0]}`
                                : `${ev.topics.length} Topics`}
                            </span>
                          )}
                          {ev.submission_deadline && (
                            <span
                              className={`rounded-full border px-2.5 py-0.5 font-mono-tech text-[10px] uppercase tracking-[0.14em] ${
                                isOnlineReels
                                  ? 'border-[#10E86B]/45 bg-[#10E86B]/12 text-[#b4ffd0]'
                                  : 'border-white/12 bg-white/[0.04] text-white/75'
                              }`}
                            >
                              Submit by {ev.submission_deadline}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="relative z-10 mt-6 space-y-3 border-t border-white/[0.08] pt-5">
                      <div className="grid grid-cols-2 gap-2.5 text-xs text-[#b7c0d4]">
                        <div className="flex items-center gap-1.5 truncate">
                          <Users className="h-3.5 w-3.5 shrink-0" style={{ color: accent }} />
                          <span className="truncate">{ev.participants}</span>
                        </div>
                        <div className="flex items-center gap-1.5 truncate">
                          <MapPin className="h-3.5 w-3.5 shrink-0" style={{ color: accent }} />
                          <span className="truncate">{ev.venue}</span>
                        </div>
                        <div className="col-span-2 flex items-center gap-1.5">
                          <CalendarClock className="h-3.5 w-3.5 shrink-0" style={{ color: accent }} />
                          <span>
                            {ev.timing} • {ev.duration}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2">
                        {isOnlineReels ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setReelsOpen(true);
                            }}
                            data-cursor="UPLOAD"
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#10E86B]/60 bg-[#10E86B]/18 px-3.5 py-2 font-mono-tech text-[10px] font-bold uppercase tracking-[0.16em] text-[#e6ffef] shadow-[0_0_20px_-6px_rgba(16,232,107,0.8)] transition hover:bg-[#10E86B]/30"
                          >
                            <Upload className="h-3.5 w-3.5 text-[#10E86B]" />
                            Upload Reel
                          </button>
                        ) : (
                          <span
                            className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.18em] transition group-hover:translate-x-0.5"
                            style={{ color: accent }}
                          >
                            Rules & Details
                          </span>
                        )}
                        <span
                          className="flex h-8 w-8 items-center justify-center rounded-full border border-white/12 bg-white/[0.04] text-white transition group-hover:border-white/35 group-hover:bg-white/10"
                        >
                          <ArrowUpRight className="h-4 w-4" />
                        </span>
                      </div>
                    </div>
                  </TiltCard3D>
                );
              })}
            </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════
            EVENT SCHEDULE TIMELINE
        ═══════════════════════════════════════════════════ */}
        <section id="schedule" className="reveal-section relative py-24 sm:py-32">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div>
                <div className="mb-4 inline-flex items-center gap-2 font-mono-tech text-xs uppercase tracking-[0.26em] text-[#0B8A42]">
                  <span className="h-[1px] w-8 bg-[#0B8A42]" />
                  03 / Mission Timeline
                </div>
                <h2 className="font-display text-3xl font-black tracking-[0.06em] text-white sm:text-5xl">
                  EVENT <span className="text-neon-gradient">SCHEDULE</span>
                </h2>
              </div>

              {/* Filter Tabs */}
              <div className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-white/10 bg-white/[0.03] p-1.5">
                {(['all', 'event', 'ceremony', 'break'] as const).map((tab) => {
                  const active = scheduleFilter === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setScheduleFilter(tab)}
                      data-cursor="FILTER"
                      className={`rounded-xl px-4 py-2 font-mono-tech text-[10px] font-semibold uppercase tracking-[0.18em] transition ${
                        active
                          ? 'bg-gradient-to-r from-[#10E86B]/25 to-[#C9A44C]/25 text-white border border-white/20'
                          : 'text-[#9aa3b8] hover:text-white border border-transparent'
                      }`}
                    >
                      {tab === 'all' ? 'All' : tab === 'event' ? 'Events' : tab === 'ceremony' ? 'Ceremony' : 'Breaks'}
                    </button>
                  );
                })}
              </div>
            </div>

            <div id="schedule-timeline" className="relative mt-14">
              {/* Vertical glowing timeline spine */}
              <div
                className="pointer-events-none absolute bottom-0 left-[18px] top-0 w-[2px] sm:left-[210px]"
                style={{
                  background:
                    'linear-gradient(180deg, var(--neon-blue), var(--purple-accent), var(--electric-pink), transparent)',
                }}
              />

              <div className="space-y-4">
                {filteredSchedule.map((item) => {
                  const isReelsSchedule =
                    item.event_slug === 'fantasy-story' ||
                    String(item.title || '').toLowerCase().includes('reel') ||
                    String(item.title || '').toLowerCase().includes('fantasy story');
                  const accent = isReelsSchedule
                    ? '#10E86B'
                    : item.session_type === 'event'
                    ? 'var(--neon-blue)'
                    : item.session_type === 'ceremony'
                    ? 'var(--electric-pink)'
                    : 'var(--purple-accent)';
                  const clickable = Boolean(item.event_slug);
                  return (
                    <div
                      key={item.id}
                      onClick={() => clickable && handleJumpToEvent(item.event_slug)}
                      data-cursor={clickable ? 'VIEW' : undefined}
                      className={`timeline-row relative flex flex-col gap-3 pl-12 sm:flex-row sm:items-center sm:gap-8 sm:pl-0 ${
                        clickable ? 'group' : ''
                      }`}
                    >
                      {/* Time column */}
                      <div
                        className={`flex items-center gap-2 font-mono-tech text-xs font-semibold sm:w-[190px] sm:justify-end sm:text-right ${
                          isReelsSchedule ? 'text-[#7dffad]' : 'text-[#10E86B]'
                        }`}
                      >
                        <Clock className="h-3.5 w-3.5 sm:hidden" />
                        <span>{item.time_label}</span>
                      </div>

                      {/* Node dot */}
                      <div
                        className={`absolute left-[11px] top-1.5 h-4 w-4 rounded-full border-2 border-[#000000] sm:left-[203px] sm:top-1/2 sm:-translate-y-1/2 ${
                          isReelsSchedule ? 'animate-pulse ring-4 ring-[#10E86B]/25' : ''
                        }`}
                        style={{
                          background: accent,
                          boxShadow: isReelsSchedule
                            ? '0 0 22px #10E86B, 0 0 10px #C9A44C'
                            : `0 0 14px ${accent}`,
                        }}
                      />

                      {/* Session card */}
                      <div
                        className={`glass-panel relative flex min-w-0 flex-1 flex-col items-start gap-2 overflow-hidden rounded-2xl border px-4 py-3.5 transition-all duration-300 sm:ml-6 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-5 sm:py-4 ${
                          isReelsSchedule
                            ? 'border-[#10E86B]/65 ring-1 ring-[#10E86B]/25'
                            : clickable
                            ? 'border-white/10 group-hover:border-[#10E86B]/45 group-hover:bg-white/[0.06]'
                            : 'border-white/10'
                        }`}
                        style={
                          isReelsSchedule
                            ? {
                                background:
                                  'linear-gradient(115deg, rgba(16,232,107,0.16) 0%, rgba(4,12,8,0.92) 48%, rgba(201,164,76,0.11) 100%)',
                                boxShadow:
                                  '0 0 32px -12px rgba(16,232,107,0.65), inset 0 1px 0 rgba(140,255,185,0.28)',
                              }
                            : undefined
                        }
                      >
                        {isReelsSchedule && (
                          <div
                            className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
                            style={{
                              background:
                                'linear-gradient(90deg, transparent, #10E86B, #C9A44C, #10E86B, transparent)',
                            }}
                          />
                        )}
                        <div>
                          <div className="flex flex-wrap items-center gap-2.5">
                            {isReelsSchedule && (
                              <Film className="h-4 w-4 shrink-0 text-[#10E86B]" />
                            )}
                            <span
                              className={`font-syne text-base font-bold sm:text-lg ${
                                isReelsSchedule ? 'text-[#e8fff0]' : 'text-white'
                              }`}
                            >
                              {item.title}
                            </span>
                            {isReelsSchedule ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10E86B]/60 bg-[#10E86B]/20 px-2.5 py-0.5 font-mono-tech text-[9px] font-bold uppercase tracking-[0.18em] text-[#b4ffd0] shadow-[0_0_16px_-4px_rgba(16,232,107,0.75)]">
                                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#10E86B]" />
                                <Globe className="h-2.5 w-2.5" />
                                Online Event
                              </span>
                            ) : (
                              <span
                                className="rounded-full px-2.5 py-0.5 font-mono-tech text-[9px] font-semibold uppercase tracking-[0.18em]"
                                style={{
                                  backgroundColor: `color-mix(in srgb, ${accent} 16%, transparent)`,
                                  color: accent,
                                }}
                              >
                                {item.session_type}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex w-full items-center justify-between gap-4 border-t border-white/[0.06] pt-2 sm:w-auto sm:justify-start sm:border-t-0 sm:pt-0">
                          <span className="inline-flex items-center gap-1.5 font-mono-tech text-xs text-[#b8c1d4]">
                            <MapPin className="h-3.5 w-3.5" style={{ color: accent }} />
                            {item.venue}
                          </span>
                          {clickable && (
                            <ArrowUpRight className="h-4 w-4 text-white/45 transition group-hover:text-[#10E86B]" />
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════
            REGISTRATION & GENERAL INSTRUCTIONS
        ═══════════════════════════════════════════════════ */}
        <section id="register" className="reveal-section relative py-24 sm:py-32">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-12 text-center">
              <div className="mb-4 inline-flex items-center gap-2 font-mono-tech text-xs uppercase tracking-[0.26em] text-[#10E86B]">
                <span className="h-[1px] w-8 bg-[#10E86B]" />
                04 / Access Pass
                <span className="h-[1px] w-8 bg-[#10E86B]" />
              </div>
              <h2 className="font-display text-3xl font-black tracking-[0.06em] text-white sm:text-5xl">
                <span className="text-neon-gradient">REGISTRATION</span>
              </h2>
            </div>

            <div className="scene-3d grid gap-6 lg:grid-cols-12">
              {/* Fee & CTA Hero Panel */}
              <TiltCard3D
                maxTilt={4}
                className="glass-panel neon-border-blue hud-corners relative overflow-hidden rounded-3xl p-7 sm:p-10 lg:col-span-7"
              >
                <div
                  className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full blur-[100px] opacity-25"
                  style={{ background: 'var(--neon-blue)' }}
                />

                <div className="relative z-10 flex flex-col justify-between gap-8">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <span className="inline-flex items-center gap-2 rounded-full border border-[#10E86B]/35 bg-[#10E86B]/10 px-3.5 py-1.5 font-mono-tech text-[10px] font-semibold uppercase tracking-[0.2em] text-[#10E86B]">
                      <Ticket className="h-3.5 w-3.5" />
                      Official Symposium Pass
                    </span>
                    <span className="font-mono-tech text-xs uppercase tracking-[0.18em] text-[#C9A44C]">
                      Deadline: {cfg.registration.deadline}
                    </span>
                  </div>

                  <div>
                    <div className="font-mono-tech text-xs uppercase tracking-[0.24em] text-[#9aa3b8]">
                      Registration Fee
                    </div>
                    <div className="mt-2 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-4">
                      <span className="font-display text-5xl font-black text-white sm:text-7xl">
                        {cfg.registration.fee}
                      </span>
                      <span className="text-xs text-[#9aa3b8] sm:text-sm">
                        {cfg.registration.feeNote}
                      </span>
                    </div>

                    {/* Includes chips */}
                    <div className="mt-6 flex flex-wrap gap-2.5">
                      {(cfg.registration.includes || []).map((inc, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.05] px-4 py-2 text-sm font-medium text-white"
                        >
                          <Utensils className="h-3.5 w-3.5 text-[#10E86B]" />
                          Includes {inc}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Registration steps */}
                  <ul className="space-y-2.5 border-t border-white/10 pt-6">
                    {(cfg.registration.instructions || []).map((line, i) => (
                      <li key={i} className="flex items-start gap-3 text-sm text-[#c7cfdf]">
                        <span className="font-mono-tech mt-0.5 text-xs font-bold text-[#10E86B]">
                          0{i + 1}
                        </span>
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="flex flex-wrap items-center gap-5 pt-2">
                    <MagneticButton
                      onClick={() => {
                        setPreselectedEvent(undefined);
                        setRegisterOpen(true);
                      }}
                      cursorLabel="REGISTER"
                      className="rounded-2xl px-8 py-4 font-display text-xs font-bold uppercase tracking-[0.18em] text-black transition hover:brightness-110 sm:text-sm"
                      style={{
                        background:
                          'linear-gradient(120deg, var(--neon-blue), #4ade80, var(--electric-pink))',
                        boxShadow: '0 0 32px -8px var(--neon-blue)',
                      }}
                    >
                      <span className="inline-flex items-center gap-2">
                        Register Now (In-Site Form)
                        <ArrowUpRight className="h-4 w-4" />
                      </span>
                    </MagneticButton>
                    {cfg.registration.paymentQrBase64 && (
                      <div className="flex items-center gap-3 rounded-2xl border border-white/12 bg-black/50 p-2.5">
                        <img
                          src={cfg.registration.paymentQrBase64}
                          alt="Official Payment QR"
                          className="h-14 w-14 rounded-lg bg-white object-contain p-1"
                        />
                        <div className="pr-2 text-xs text-[#b8c4be]">
                          <div className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-[#10E86B]">
                            Scan & Pay
                          </div>
                          <div>Upload screenshot in form</div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </TiltCard3D>

              {/* General Instructions Panel */}
              <TiltCard3D
                maxTilt={4}
                glareColor="rgba(201, 164, 76, 0.14)"
                className="glass-panel rounded-3xl border border-white/10 p-7 sm:p-9 lg:col-span-5"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C9A44C]/40 bg-[#C9A44C]/12 text-[#C9A44C]">
                    <ShieldCheck className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="font-mono-tech text-[10px] uppercase tracking-[0.22em] text-[#C9A44C]">
                      Mandatory Protocol
                    </div>
                    <h3 className="font-display text-xl font-bold text-white">
                      General Instructions
                    </h3>
                  </div>
                </div>

                <ul className="mt-7 space-y-4">
                  {(cfg.registration.generalInstructions || []).map((rule, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] px-4 py-3 text-sm leading-relaxed text-[#d0d7e6]"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#10E86B]" />
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </TiltCard3D>
            </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════
            CONTACT SECTION
        ═══════════════════════════════════════════════════ */}
        <section id="contact" className="reveal-section relative py-24 sm:py-32">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <div className="mb-4 inline-flex items-center gap-2 font-mono-tech text-xs uppercase tracking-[0.26em] text-[#C9A44C]">
                <span className="h-[1px] w-8 bg-[#C9A44C]" />
                05 / Command Desk
                <span className="h-[1px] w-8 bg-[#C9A44C]" />
              </div>
              <h2 className="font-display text-3xl font-black tracking-[0.06em] text-white sm:text-5xl">
                GET IN <span className="text-neon-gradient">TOUCH</span>
              </h2>
            </div>

            <div className="scene-3d mt-14 grid gap-6 md:grid-cols-3">
              {(cfg.contact.coordinators || []).map((person, idx) => {
                const accent = idx % 2 === 0 ? 'var(--neon-blue)' : 'var(--electric-pink)';
                return (
                  <TiltCard3D
                    key={idx}
                    maxTilt={7}
                    className="glass-panel group relative overflow-hidden rounded-3xl border border-white/10 p-7 hover:border-white/25"
                  >
                    <div
                      className="absolute inset-x-0 top-0 h-[2px]"
                      style={{
                        background: `linear-gradient(90deg, transparent, ${accent}, transparent)`,
                      }}
                    />
                    <span
                      className="flex h-12 w-12 items-center justify-center rounded-2xl border"
                      style={{
                        borderColor: `color-mix(in srgb, ${accent} 45%, transparent)`,
                        backgroundColor: `color-mix(in srgb, ${accent} 14%, transparent)`,
                        color: accent,
                      }}
                    >
                      <Phone className="h-5 w-5" />
                    </span>

                    <div className="font-mono-tech mt-5 text-[10px] uppercase tracking-[0.22em] text-[#9aa3b8]">
                      {person.role || 'Coordinator'}
                    </div>
                    <h3 className="font-syne mt-1 text-xl font-bold text-white">
                      {person.name}
                    </h3>

                    <div className="mt-5 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
                      <a
                        href={`tel:${person.phone.replace(/\s+/g, '')}`}
                        data-cursor="CALL"
                        className="font-mono-tech text-sm font-semibold tracking-wider text-white transition hover:text-[#10E86B]"
                      >
                        {person.phone}
                      </a>
                      <button
                        type="button"
                        onClick={() => copyText(person.phone, person.name)}
                        aria-label={`Copy phone number for ${person.name}`}
                        className="text-white/45 transition hover:text-white"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                    </div>
                  </TiltCard3D>
                );
              })}

              {/* Email Card */}
              <TiltCard3D
                maxTilt={7}
                className="glass-panel group relative overflow-hidden rounded-3xl border border-white/10 p-7 hover:border-white/25"
              >
                <div
                  className="absolute inset-x-0 top-0 h-[2px]"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent, var(--purple-accent), transparent)',
                  }}
                />
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#0B8A42]/45 bg-[#0B8A42]/15 text-[#0B8A42]">
                  <Mail className="h-5 w-5" />
                </span>

                <div className="font-mono-tech mt-5 text-[10px] uppercase tracking-[0.22em] text-[#9aa3b8]">
                  Official Email & Submissions
                </div>
                <h3 className="font-syne mt-1 text-xl font-bold text-white">
                  Direct Inbox
                </h3>

                <div className="mt-5 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
                  <a
                    href={`mailto:${cfg.contact.email}`}
                    data-cursor="MAIL"
                    className="truncate font-mono-tech text-xs font-semibold text-white transition hover:text-[#10E86B] sm:text-sm"
                  >
                    {cfg.contact.email}
                  </a>
                  <button
                    type="button"
                    onClick={() => copyText(cfg.contact.email, 'Email address')}
                    aria-label="Copy official email address"
                    className="shrink-0 text-white/45 transition hover:text-white"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                </div>
              </TiltCard3D>
            </div>
          </div>
        </section>
      </main>

      <Footer config={cfg} onReplayIntro={handleReplayIntro} />

      <EventModal
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onRegisterForEvent={(eventTitle) => {
          setPreselectedEvent(eventTitle);
          setRegisterOpen(true);
        }}
        onUploadReel={() => setReelsOpen(true)}
      />

      <ReelsUploadModal
        open={reelsOpen}
        onClose={() => setReelsOpen(false)}
      />

      <RegistrationModal
        open={registerOpen}
        config={cfg}
        events={events}
        preselectedEventTitle={preselectedEvent}
        onClose={() => setRegisterOpen(false)}
      />
    </div>
  );
}
