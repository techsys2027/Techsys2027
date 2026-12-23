import { Link } from 'react-router-dom';
import { Lock, Mail, Sparkles } from 'lucide-react';
import type { SiteConfig } from '../types';
import { SITE_LOGO_URL } from '../lib/logos';

interface FooterProps {
  config: SiteConfig;
  onReplayIntro?: () => void;
}

export function Footer({ config, onReplayIntro }: FooterProps) {
  return (
    <footer className="relative z-10 border-t border-white/[0.08] bg-black/82 backdrop-blur-xl">
      <div
        className="h-[1px] w-full"
        style={{
          background:
            'linear-gradient(90deg, transparent, var(--neon-blue), var(--purple-accent), var(--electric-pink), transparent)',
        }}
      />
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <div className="flex items-center gap-3">
              <img
                src={SITE_LOGO_URL}
                alt="TECHSYS'27 logo"
                className="h-11 w-11 rounded-xl border border-white/15 bg-black/70 object-contain p-1 shadow-[0_0_20px_-6px_var(--neon-blue)]"
              />
              <div className="font-doomsday title-3d-metal text-2xl font-black tracking-[0.14em] sm:text-3xl">
                <span className="doomsday-title-metal">{config.brand.title}</span>
              </div>
            </div>
            {config.brand.tagline && (
              <p className="font-mono-tech mt-2 text-xs uppercase tracking-[0.28em] text-[#10E86B]">
                {config.brand.tagline}
              </p>
            )}
            <p className="font-doomsday mt-3 text-sm font-bold tracking-[0.12em] text-[#e8efeb] sm:text-base">
              {config.brand.college}
            </p>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#9aa3b8]">
              {config.brand.department}
            </p>
          </div>

          <div className="md:col-span-3">
            <h4 className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.24em] text-white/55">
              Navigation
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-[#9aa3b8]">
              <li><a href="#home" className="transition hover:text-white">Home</a></li>
              <li><a href="#about" className="transition hover:text-white">About TECHSYS</a></li>
              <li><a href="#events" className="transition hover:text-white">Events</a></li>
              <li><a href="#schedule" className="transition hover:text-white">Schedule</a></li>
              <li><a href="#register" className="transition hover:text-white">Registration</a></li>
              <li><a href="#contact" className="transition hover:text-white">Contact</a></li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <h4 className="font-mono-tech text-[11px] font-semibold uppercase tracking-[0.24em] text-white/55">
              Direct Link
            </h4>
            <a
              href={`mailto:${config.contact.email}`}
              className="mt-4 inline-flex items-center gap-2 text-sm text-white transition hover:text-[#10E86B]"
            >
              <Mail className="h-4 w-4 text-[#10E86B]" />
              {config.contact.email}
            </a>
            <div className="mt-5 flex flex-wrap gap-3">
              {onReplayIntro && (
                <button
                  type="button"
                  onClick={onReplayIntro}
                  data-cursor="PLAY"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 font-mono-tech text-[10px] uppercase tracking-[0.16em] text-white/70 transition hover:border-white/25 hover:text-white"
                >
                  <Sparkles className="h-3 w-3 text-[#C9A44C]" />
                  Replay Intro
                </button>
              )}
              <Link
                to="/admin"
                data-cursor="CMS"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 font-mono-tech text-[10px] uppercase tracking-[0.16em] text-white/70 transition hover:border-white/25 hover:text-white"
              >
                <Lock className="h-3 w-3 text-[#10E86B]" />
                Admin Panel
              </Link>
            </div>
            <div className="mt-6 flex flex-col items-start gap-2.5">
              <span className="font-mono-tech text-[10px] uppercase tracking-[0.26em] text-[#98a69e]">
                Powered by
              </span>
              <a
                href="https://inovexa-technologies.netlify.app/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Inovexa Technologies — Your Vision, Our Technology"
                className="group inline-flex items-center rounded-2xl border border-white/15 bg-white px-4 py-2.5 shadow-[0_0_28px_-10px_rgba(16,232,107,0.45)] transition duration-300 hover:-translate-y-0.5 hover:border-[#10E86B]/70 hover:shadow-[0_0_34px_-6px_rgba(16,232,107,0.65)]"
              >
                <img
                  src="/img/inovexa-logo.jpg"
                  alt="Inovexa Technologies — Your Vision, Our Technology"
                  className="h-9 w-auto object-contain sm:h-11"
                />
              </a>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-white/[0.07] pt-6 text-xs text-[#7e879b] sm:flex-row">
          <p>{config.footer.copyright}</p>
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.2em]">
            {config.brand.eventDateLabel} • {config.brand.eventType}
          </p>
        </div>
      </div>
    </footer>
  );
}
