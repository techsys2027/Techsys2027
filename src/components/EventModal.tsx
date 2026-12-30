import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Film,
  Globe,
  Hourglass,
  Mail,
  MapPin,
  Sparkles,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type { EventItem } from '../types';
import { getEventIcon } from '../lib/icons';
import { getEventLogoUrl } from '../lib/logos';

interface EventModalProps {
  event: EventItem | null;
  onClose: () => void;
  onRegisterForEvent: (eventTitle: string) => void;
  onUploadReel?: () => void;
}

export function EventModal({
  event,
  onClose,
  onRegisterForEvent,
  onUploadReel,
}: EventModalProps) {
  useEffect(() => {
    if (!event) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [event, onClose]);

  const Icon = event ? getEventIcon(event.icon_key) : null;
  const logoUrl = event ? getEventLogoUrl(event.slug, event.title) : null;
  const isOnlineReels =
    event?.slug === 'fantasy-story' ||
    String(event?.category || '').toLowerCase().includes('online');

  return (
    <AnimatePresence>
      {event && Icon && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[180] flex items-center justify-center bg-black/80 p-3 backdrop-blur-md sm:p-6"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.96 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="glass-panel-strong relative max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-white/15 shadow-[0_30px_100px_rgba(0,0,0,0.9)] sm:rounded-3xl"
            style={{
              boxShadow: `0 0 60px -24px ${event.accent_color}`,
            }}
          >
            {/* Top accent bar */}
            <div
              className="sticky top-0 z-20 flex items-center justify-between border-b border-white/10 bg-[#040705]/90 px-6 py-4 backdrop-blur-xl sm:px-8"
            >
              <div className="flex items-center gap-3">
                {logoUrl ? (
                  <span
                    className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-black/75 p-1"
                    style={{
                      borderColor: `${event.accent_color}66`,
                      boxShadow: `0 0 20px -8px ${event.accent_color}`,
                    }}
                  >
                    <img
                      src={logoUrl}
                      alt={event.title}
                      className="h-full w-full rounded-lg object-contain"
                    />
                  </span>
                ) : (
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-xl border"
                    style={{
                      borderColor: `${event.accent_color}66`,
                      backgroundColor: `${event.accent_color}1A`,
                      color: event.accent_color,
                    }}
                  >
                    <Icon className="h-4.5 w-4.5" />
                  </span>
                )}
                <div>
                  <div
                    className="flex flex-wrap items-center gap-2 font-mono-tech text-[10px] font-semibold uppercase tracking-[0.22em]"
                    style={{ color: event.accent_color }}
                  >
                    <span>{event.category}</span>
                    {isOnlineReels && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#10E86B]/55 bg-[#10E86B]/15 px-2 py-0.5 text-[9px] text-[#7dffad]">
                        <Globe className="h-2.5 w-2.5" />
                        Online Only
                      </span>
                    )}
                  </div>
                  <h2 className="font-display text-lg font-bold tracking-[0.08em] text-white sm:text-xl">
                    {event.title}
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                data-cursor="CLOSE"
                aria-label="Close event details"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/12 bg-white/[0.04] text-white/75 transition hover:border-white/30 hover:text-white"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            {event.banner_url && (
              <div className="relative h-52 w-full overflow-hidden border-b border-white/10">
                <img
                  src={event.banner_url}
                  alt={event.title}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#040705] via-[#040705]/30 to-transparent" />
              </div>
            )}

            <div className="space-y-7 p-6 sm:p-8">
              <p className="text-base leading-relaxed text-[#cfd6e6]">
                {event.description}
              </p>

              {/* Key specs grid */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex items-center gap-2 font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#9aa3b8]">
                    <Users className="h-3.5 w-3.5" style={{ color: event.accent_color }} />
                    Team Size
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-white">
                    {event.participants}
                  </div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex items-center gap-2 font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#9aa3b8]">
                    <Hourglass className="h-3.5 w-3.5" style={{ color: event.accent_color }} />
                    Duration
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-white">
                    {event.duration}
                  </div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex items-center gap-2 font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#9aa3b8]">
                    <CalendarClock className="h-3.5 w-3.5" style={{ color: event.accent_color }} />
                    Timing
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-white">
                    {event.timing}
                  </div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex items-center gap-2 font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#9aa3b8]">
                    <MapPin className="h-3.5 w-3.5" style={{ color: event.accent_color }} />
                    Venue
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-white">
                    {event.venue}
                  </div>
                </div>
              </div>

              {/* Topics / Theme */}
              {event.topics && event.topics.length > 0 && (
                <div>
                  <h3 className="font-mono-tech mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-white">
                    <Sparkles className="h-3.5 w-3.5" style={{ color: event.accent_color }} />
                    {event.topics.length === 1 ? 'Official Theme' : 'Presentation Topics'}
                  </h3>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {event.topics.map((topic, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-[#dce2f0]"
                      >
                        <span
                          className="font-mono-tech mt-0.5 text-[11px] font-bold"
                          style={{ color: event.accent_color }}
                        >
                          0{idx + 1}
                        </span>
                        <span>{topic}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Rules */}
              {event.rules && event.rules.length > 0 && (
                <div>
                  <h3 className="font-mono-tech mb-3 text-xs font-semibold uppercase tracking-[0.22em] text-white">
                    Rules & Regulations
                  </h3>
                  <ul className="space-y-2.5">
                    {event.rules.map((rule, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-3 text-sm leading-relaxed text-[#c6cde0]"
                      >
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0"
                          style={{ color: event.accent_color }}
                        />
                        <span>{rule}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Soft copy / Online reel submission callout */}
              {(event.submission_deadline || event.submission_email || isOnlineReels) && (
                <div
                  className="rounded-2xl border p-4 sm:p-5"
                  style={{
                    borderColor: `${event.accent_color}55`,
                    background: isOnlineReels
                      ? 'linear-gradient(125deg, rgba(16,232,107,0.16), rgba(11,138,66,0.12), rgba(201,164,76,0.08))'
                      : `linear-gradient(120deg, ${event.accent_color}14, rgba(11,138,66,0.08))`,
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-1.5 font-mono-tech text-[10px] font-semibold uppercase tracking-[0.2em] text-white/80">
                        {isOnlineReels && <Film className="h-3.5 w-3.5 text-[#10E86B]" />}
                        {isOnlineReels
                          ? 'Online Reel Submission Portal'
                          : 'Soft Copy Submission Required'}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-white">
                        {event.submission_deadline && (
                          <span>
                            Deadline: <strong>{event.submission_deadline}</strong>
                          </span>
                        )}
                        {event.submission_email && (
                          <a
                            href={`mailto:${event.submission_email}`}
                            className="inline-flex items-center gap-1.5 font-semibold underline decoration-white/30 underline-offset-4 hover:decoration-white"
                          >
                            <Mail className="h-3.5 w-3.5" />
                            {event.submission_email}
                          </a>
                        )}
                      </div>
                    </div>
                    {isOnlineReels && onUploadReel && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onUploadReel();
                        }}
                        className="inline-flex items-center gap-2 rounded-xl border border-[#10E86B]/60 bg-[#10E86B]/20 px-4 py-2.5 font-display text-[11px] font-bold uppercase tracking-[0.14em] text-[#e6ffef] shadow-[0_0_24px_-8px_rgba(16,232,107,0.75)] transition hover:bg-[#10E86B]/30"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        Upload Reel Now
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Footer registration action */}
              <div className="flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-5 sm:flex-row sm:items-center">
                <p className="text-xs leading-relaxed text-[#9aa3b8]">
                  {event.registration_info ||
                    'Complete registration on the official form before the deadline.'}
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  {isOnlineReels && onUploadReel && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onUploadReel();
                      }}
                      className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[#10E86B]/55 bg-[#10E86B]/15 px-4 py-3 font-display text-xs font-bold uppercase tracking-[0.14em] text-[#7dffad] transition hover:bg-[#10E86B]/25"
                    >
                      <Upload className="h-4 w-4" />
                      Upload Reel
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const title = event.title;
                      onClose();
                      onRegisterForEvent(title);
                    }}
                    data-cursor="JOIN"
                    className="inline-flex shrink-0 items-center gap-2 rounded-xl px-5 py-3 font-display text-xs font-bold uppercase tracking-[0.16em] text-black transition hover:brightness-110"
                    style={{
                      background: `linear-gradient(120deg, ${event.accent_color}, #10E86B)`,
                      boxShadow: `0 0 26px -8px ${event.accent_color}`,
                    }}
                  >
                    Register Team
                    <ArrowUpRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
