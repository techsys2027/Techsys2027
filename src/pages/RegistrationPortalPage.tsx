import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, RefreshCw, Ticket } from 'lucide-react';
import type { RegistrationItem, SiteConfig } from '../types';
import { apiRequest } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../components/Toast';
import { RegistrationsTab } from '../components/admin/RegistrationsTab';

export function RegistrationPortalPage() {
  const { logout } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();

  const [registrations, setRegistrations] = useState<RegistrationItem[]>([]);
  const [config, setConfig] = useState<SiteConfig | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    try {
      const [rg, st] = await Promise.all([
        apiRequest<{ registrations: RegistrationItem[] }>('/api/admin/registrations'),
        apiRequest<{ publishedConfig: SiteConfig }>('/api/admin/settings'),
      ]);
      setRegistrations(rg.registrations);
      setConfig(st.publishedConfig);
    } catch (err: any) {
      if (err?.status === 401) navigate('/admin/login', { replace: true });
      else push(err?.message || 'Failed to load registration desk', 'error');
    } finally {
      setLoading(false);
    }
  }, [navigate, push]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (loading || !config) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-black text-white">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/15 border-t-[#10E86B]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#040705]/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#10E86B]/45 bg-[#10E86B]/15 text-[#10E86B]">
              <Ticket className="h-5 w-5" />
            </span>
            <div>
              <div className="font-mono-tech text-[9px] uppercase tracking-[0.2em] text-[#10E86B]">
                Registration Desk Module
              </div>
              <h1 className="font-doomsday text-base font-black tracking-wider text-white sm:text-lg">
                TECHSYS&apos;27 DESK
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadAll}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-xs text-white/80 hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[#10E86B]" />
              Refresh
            </button>
            <Link
              to="/"
              className="rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-xs text-white/80 hover:text-white"
            >
              Public Site
            </Link>
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/admin/login', { replace: true });
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#C9A44C]/35 bg-[#C9A44C]/10 px-3 py-2 text-xs text-[#C9A44C]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <RegistrationsTab
          registrations={registrations}
          config={config}
          onRefresh={loadAll}
          onQrUpdated={(next) => setConfig(next)}
        />
      </main>
    </div>
  );
}
