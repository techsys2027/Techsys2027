import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, X, Lock, ArrowUpRight } from 'lucide-react';
import type { SiteConfig } from '../types';
import { COLLEGE_LOGO_URL, SITE_LOGO_URL } from '../lib/logos';

interface NavbarProps {
  config: SiteConfig;
  onOpenRegister: () => void;
}

const NAV_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'About', href: '#about' },
  { label: 'Events', href: '#events' },
  { label: 'Schedule', href: '#schedule' },
  { label: 'Register', href: '#register' },
  { label: 'Contact', href: '#contact' },
];

export function Navbar({ config, onOpenRegister }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <header
        className={`fixed left-0 right-0 top-0 z-50 transition-all duration-300 ${
          scrolled ? 'py-3' : 'py-5'
        }`}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div
            className={`flex w-full items-center justify-between rounded-2xl px-4 py-2.5 transition-all duration-300 sm:px-5 ${
              scrolled
                ? 'glass-panel-strong shadow-[0_12px_40px_rgba(0,0,0,0.45)]'
                : 'border border-white/[0.06] bg-black/20 backdrop-blur-md'
            }`}
          >
            {/* Brand: College Logo + Event Logo + TECHSYS'27 */}
            <a
              href="#home"
              data-cursor="HOME"
              className="flex items-center gap-2 sm:gap-2.5 group"
            >
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#C9A44C]/45 bg-white p-0.5 transition-transform duration-300 group-hover:scale-105"
                style={{
                  boxShadow: '0 0 16px -6px rgba(201,164,76,0.55)',
                }}
              >
                <img
                  src={COLLEGE_LOGO_URL}
                  alt="Rajapalayam Rajus' College logo"
                  className="h-full w-full rounded-[6px] object-contain"
                />
              </div>
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/15 bg-black/80 p-0.5 transition-transform duration-300 group-hover:scale-105"
                style={{
                  boxShadow: '0 0 18px -4px var(--neon-blue)',
                }}
              >
                <img
                  src={SITE_LOGO_URL}
                  alt="TECHSYS'27 logo"
                  className="h-full w-full object-contain"
                />
              </div>
              <span className="font-doomsday text-sm font-black tracking-[0.14em] text-[#e6efea] sm:text-base sm:tracking-[0.16em]">
                {config.brand.title}
              </span>
            </a>

            {/* Desktop Nav */}
            <nav className="hidden items-center gap-1 lg:flex" aria-label="Main navigation">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  data-cursor="GO"
                  className="rounded-lg px-3.5 py-2 text-xs font-medium uppercase tracking-[0.16em] text-[#b8c1d4] transition-colors hover:bg-white/[0.06] hover:text-white"
                >
                  {item.label}
                </a>
              ))}
            </nav>

            {/* Right Actions */}
            <div className="hidden items-center gap-2.5 lg:flex">
              <Link
                to="/admin"
                data-cursor="CMS"
                title="Admin Dashboard"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 font-mono-tech text-[11px] uppercase tracking-[0.14em] text-white/65 transition hover:border-white/25 hover:text-white"
              >
                <Lock className="h-3.5 w-3.5" />
                Admin
              </Link>
              <button
                type="button"
                onClick={onOpenRegister}
                data-cursor="JOIN"
                className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-display text-[11px] font-bold uppercase tracking-[0.14em] text-black transition hover:brightness-110"
                style={{
                  background:
                    'linear-gradient(120deg, var(--neon-blue), #4ade80, var(--electric-pink))',
                  boxShadow: '0 0 24px -6px var(--neon-blue)',
                }}
              >
                Register
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Mobile Trigger */}
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="Toggle navigation menu"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/12 bg-white/[0.05] text-white lg:hidden"
            >
              {menuOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Fullscreen Menu */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 flex flex-col justify-between bg-[#000000]/95 px-6 pb-10 pt-28 backdrop-blur-2xl lg:hidden"
          >
            <div className="bg-cyber-grid pointer-events-none absolute inset-0 opacity-40" />
            <nav className="relative z-10 flex flex-col gap-3">
              {NAV_LINKS.map((item, idx) => (
                <motion.a
                  key={item.href}
                  href={item.href}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  onClick={() => setMenuOpen(false)}
                  className="font-display border-b border-white/[0.08] py-3.5 text-2xl font-bold tracking-[0.1em] text-white/90 transition hover:text-[#10E86B]"
                >
                  <span className="font-mono-tech mr-4 text-xs text-[#10E86B]/80">
                    0{idx + 1}
                  </span>
                  {item.label}
                </motion.a>
              ))}
            </nav>

            <div className="relative z-10 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenRegister();
                }}
                className="flex items-center justify-center gap-2 rounded-xl py-3.5 font-display text-sm font-bold uppercase tracking-[0.16em] text-black"
                style={{
                  background:
                    'linear-gradient(120deg, var(--neon-blue), #4ade80, var(--electric-pink))',
                }}
              >
                {config.registration.ctaLabel}
                <ArrowUpRight className="h-4 w-4" />
              </button>
              <Link
                to="/admin"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] py-3 font-mono-tech text-xs uppercase tracking-[0.18em] text-white/75"
              >
                <Lock className="h-3.5 w-3.5" />
                Admin Console
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
