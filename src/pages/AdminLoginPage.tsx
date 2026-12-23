import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../components/Toast';

export function AdminLoginPage() {
  const { login } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      push('Authenticated successfully', 'success');
      navigate('/admin', { replace: true });
    } catch (err: any) {
      setError(err?.message || 'Authentication failed. Check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-black px-4 py-12 text-white">
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 25% 30%, rgba(16,232,107,0.12), transparent 45%), radial-gradient(circle at 75% 70%, rgba(201,164,76,0.08), transparent 48%)',
        }}
      />
      <div className="scanline-overlay fixed inset-0 opacity-30" />

      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="glass-panel-strong hud-corners relative z-10 w-full max-w-md rounded-3xl border border-white/12 p-8 shadow-[0_30px_90px_rgba(0,0,0,0.75)] sm:p-10"
      >
        <div className="mb-8 flex flex-col items-center text-center">
          <div
            className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#10E86B]/45 bg-[#10E86B]/12 text-[#10E86B]"
            style={{ boxShadow: '0 0 32px -8px #10E86B' }}
          >
            <Lock className="h-6 w-6" />
          </div>
          <div className="font-mono-tech mt-5 text-[10px] uppercase tracking-[0.28em] text-[#10E86B]">
            Restricted Control Plane
          </div>
          <h1 className="font-display mt-2 text-2xl font-black tracking-[0.1em] text-neon-gradient sm:text-3xl">
            TECHSYS'27 CMS
          </h1>
          <p className="mt-2 text-xs text-[#9aa3b8]">
            Sign in with your Admin, Event Coordinator, Registration Desk, or Prize Distributor account.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-500/60 bg-red-950/60 px-4 py-3 text-xs font-medium text-red-200"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="admin-username"
              className="font-mono-tech mb-2 block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#9aa3b8]"
            >
              Username
            </label>
            <input
              id="admin-username"
              type="text"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter admin username"
              className="w-full rounded-xl border border-white/12 bg-black/50 px-4 py-3 text-sm text-white placeholder-white/30 outline-none transition focus:border-[#10E86B]/70 focus:ring-2 focus:ring-[#10E86B]/20"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="font-mono-tech mb-2 block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#9aa3b8]"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="admin-password"
                type={showPass ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full rounded-xl border border-white/12 bg-black/50 px-4 py-3 pr-11 text-sm text-white placeholder-white/30 outline-none transition focus:border-[#10E86B]/70 focus:ring-2 focus:ring-[#10E86B]/20"
              />
              <button
                type="button"
                onClick={() => setShowPass((s) => !s)}
                aria-label={showPass ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-white/45 transition hover:text-white"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl py-3.5 font-display text-xs font-bold uppercase tracking-[0.18em] text-white transition hover:brightness-115 disabled:opacity-60"
            style={{
              background:
                'linear-gradient(120deg, #10E86B, #0B8A42, #C9A44C)',
              boxShadow: '0 0 28px -8px #10E86B',
            }}
          >
            <ShieldCheck className="h-4 w-4" />
            {submitting ? 'Authenticating...' : 'Enter Control Panel'}
          </button>
        </form>

        <div className="mt-7 border-t border-white/10 pt-5 text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 font-mono-tech text-[11px] uppercase tracking-[0.18em] text-[#9aa3b8] transition hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to Public Site
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
