import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut, RefreshCw, Trophy } from 'lucide-react';
import type { PortalMessage, ScoreSheetItem } from '../types';
import { apiRequest } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../components/Toast';
import { ScoreSheetsTab } from '../components/admin/ScoreSheetsTab';

const COMPETITIVE_EVENTS = [
  { slug: 'mystery-awaits', title: 'MYSTERY AWAITS' },
  { slug: 'word-rush', title: 'WORD RUSH' },
  { slug: 'idea-ignite', title: 'IDEA IGNITE' },
  { slug: 'e-sports', title: 'E-SPORTS' },
  { slug: 'eco-face', title: 'ECO FACE' },
  { slug: 'promptopia', title: 'PROMPTOPIA' },
  { slug: 'talent-spot-light', title: 'TALENT SPOT LIGHT' },
  { slug: 'fantasy-story', title: 'FANTASY STORY' },
];

export function PrizePortalPage() {
  const { admin, logout } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();

  const [scoreSheets, setScoreSheets] = useState<ScoreSheetItem[]>([]);
  const [messages, setMessages] = useState<PortalMessage[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    try {
      const [ss, msg] = await Promise.all([
        apiRequest<{ scoreSheets: ScoreSheetItem[] }>('/api/portal/score-sheets'),
        apiRequest<{ messages: PortalMessage[] }>('/api/portal/messages'),
      ]);
      setScoreSheets(ss.scoreSheets);
      setMessages(msg.messages);
    } catch (err: any) {
      if (err?.status === 401) navigate('/admin/login', { replace: true });
      else push(err?.message || 'Failed to load prize dashboard', 'error');
    } finally {
      setLoading(false);
    }
  }, [navigate, push]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-black text-white">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/15 border-t-[#C9A44C]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#040705]/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#C9A44C]/45 bg-[#C9A44C]/15 text-[#C9A44C]">
              <Trophy className="h-5 w-5" />
            </span>
            <div>
              <div className="font-mono-tech text-[9px] uppercase tracking-[0.2em] text-[#C9A44C]">
                Prize Distribution Module
              </div>
              <h1 className="font-doomsday text-base font-black tracking-wider text-white sm:text-lg">
                TECHSYS&apos;27 RESULTS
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

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* Live 8-event Prize Status Board */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {COMPETITIVE_EVENTS.map((ev) => {
            const eventSheets = scoreSheets.filter((s) => s.event_slug === ev.slug);
            const distributed = eventSheets.some((s) => s.prize_status === 'distributed');
            const received = eventSheets.length > 0;
            return (
              <div
                key={ev.slug}
                className="glass-panel rounded-2xl border border-white/10 p-4"
              >
                <div className="font-doomsday text-sm font-black tracking-wider text-white">
                  {ev.title}
                </div>
                <div className="mt-2 flex items-center justify-between text-xs">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono-tech text-[9px] font-semibold uppercase ${
                      distributed
                        ? 'bg-[#10E86B]/20 text-[#10E86B]'
                        : received
                        ? 'bg-[#C9A44C]/20 text-[#C9A44C]'
                        : 'bg-white/[0.06] text-[#98a69e]'
                    }`}
                  >
                    {distributed
                      ? 'Distributed'
                      : received
                      ? 'Sheet Received'
                      : 'Awaiting Sheet'}
                  </span>
                  <span className="font-mono-tech text-[10px] text-[#98a69e]">
                    {eventSheets.length} file{eventSheets.length === 1 ? '' : 's'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <ScoreSheetsTab
          scoreSheets={scoreSheets}
          messages={messages}
          canMarkDistributed
          canDelete={false}
          defaultSenderName={admin?.displayName || 'Prize Distributor'}
          onRefresh={loadAll}
        />
      </main>
    </div>
  );
}
