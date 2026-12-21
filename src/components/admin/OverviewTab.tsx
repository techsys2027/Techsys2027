import {
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  History,
  Image as ImageIcon,
  Layers,
  Sparkles,
} from 'lucide-react';
import type { AdminOverview } from '../../types';
import { formatInKolkata } from '../../lib/countdown';
import { computeCountdown } from '../../lib/countdown';

interface OverviewTabProps {
  overview: AdminOverview | null;
  onNavigate: (tab: string) => void;
}

export function OverviewTab({ overview, onNavigate }: OverviewTabProps) {
  if (!overview) {
    return (
      <div className="glass-panel rounded-2xl p-8 text-center text-sm text-[#9aa3b8]">
        Loading dashboard overview...
      </div>
    );
  }

  const countdown = overview.contentStatus.targetIso
    ? computeCountdown(
        overview.contentStatus.targetIso,
        overview.contentStatus.endIso || ''
      )
    : null;

  const cards = [
    {
      label: 'Registrations',
      value: overview.stats.totalRegistrations ?? 0,
      sub: `${overview.stats.pendingRegistrations ?? 0} pending • ${overview.stats.verifiedRegistrations ?? 0} verified`,
      icon: Sparkles,
      accent: '#10E86B',
      tab: 'registrations',
    },
    {
      label: 'Total Events',
      value: overview.stats.totalEvents,
      sub: `${overview.stats.publishedEvents} published • ${overview.stats.draftEvents} hidden`,
      icon: Layers,
      accent: '#10E86B',
      tab: 'events',
    },
    {
      label: 'Schedule Sessions',
      value: overview.stats.scheduleSessions,
      sub: 'Timeline items synced live',
      icon: CalendarClock,
      accent: '#0B8A42',
      tab: 'schedule',
    },
    {
      label: 'Saved Revisions',
      value: overview.stats.revisions,
      sub: 'Restorable config snapshots',
      icon: History,
      accent: '#C9A44C',
      tab: 'revisions',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Status Banner */}
      <div
        className="glass-panel flex flex-col justify-between gap-4 rounded-2xl border p-6 sm:flex-row sm:items-center"
        style={{
          borderColor: overview.contentStatus.hasUnpublishedChanges
            ? 'rgba(201,164,76,0.45)'
            : 'rgba(16,232,107,0.35)',
        }}
      >
        <div className="flex items-start gap-3">
          {overview.contentStatus.hasUnpublishedChanges ? (
            <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-[#C9A44C]" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#10E86B]" />
          )}
          <div>
            <div className="font-mono-tech text-[10px] uppercase tracking-[0.22em] text-[#9aa3b8]">
              Website Content Status
            </div>
            <div className="mt-1 font-syne text-lg font-bold text-white">
              {overview.contentStatus.hasUnpublishedChanges
                ? 'Unpublished draft changes pending'
                : 'All site content is live & published'}
            </div>
            {overview.contentStatus.publishedAt && (
              <p className="mt-0.5 text-xs text-[#9aa3b8]">
                Last published: {overview.contentStatus.publishedAt} UTC
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <a
            href="/?preview=draft"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-medium text-white transition hover:bg-white/10"
          >
            <Eye className="h-3.5 w-3.5 text-[#10E86B]" />
            Preview Draft
          </a>
          <button
            type="button"
            onClick={() => onNavigate('content')}
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white transition hover:brightness-110"
            style={{
              background: 'linear-gradient(120deg, #10E86B, #0B8A42)',
            }}
          >
            Edit Content
          </button>
        </div>
      </div>

      {/* Stat Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <button
              key={c.label}
              type="button"
              onClick={() => onNavigate(c.tab)}
              className="glass-panel group rounded-2xl border border-white/10 p-5 text-left transition hover:-translate-y-0.5 hover:border-white/25"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#9aa3b8]">
                  {c.label}
                </span>
                <Icon className="h-4.5 w-4.5" style={{ color: c.accent }} />
              </div>
              <div
                className="font-display mt-3 text-3xl font-black text-white"
                style={{ textShadow: `0 0 24px ${c.accent}55` }}
              >
                {c.value}
              </div>
              <div className="mt-1.5 text-xs text-[#9aa3b8]">{c.sub}</div>
            </button>
          );
        })}
      </div>

      {/* Countdown & Quick Preview */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="glass-panel rounded-2xl border border-white/10 p-6">
          <div className="flex items-center justify-between">
            <h3 className="font-syne text-base font-bold text-white">
              Live Countdown Target
            </h3>
            <Clock className="h-4 w-4 text-[#10E86B]" />
          </div>
          {overview.contentStatus.targetIso && (
            <div className="mt-4 space-y-3">
              <div className="rounded-xl border border-white/10 bg-black/40 p-4">
                <div className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#9aa3b8]">
                  Inauguration (Asia/Kolkata)
                </div>
                <div className="mt-1 text-sm font-semibold text-white">
                  {formatInKolkata(overview.contentStatus.targetIso)}
                </div>
              </div>
              {countdown && (
                <div className="grid grid-cols-4 gap-2 text-center">
                  {[
                    { k: 'Days', v: countdown.days },
                    { k: 'Hours', v: countdown.hours },
                    { k: 'Mins', v: countdown.minutes },
                    { k: 'Secs', v: countdown.seconds },
                  ].map((d) => (
                    <div
                      key={d.k}
                      className="rounded-xl border border-white/10 bg-white/[0.03] py-3"
                    >
                      <div className="font-display text-lg font-bold text-[#10E86B]">
                        {String(d.v).padStart(2, '0')}
                      </div>
                      <div className="font-mono-tech text-[9px] uppercase tracking-[0.16em] text-[#9aa3b8]">
                        {d.k}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="glass-panel rounded-2xl border border-white/10 p-6">
          <div className="flex items-center justify-between">
            <h3 className="font-syne text-base font-bold text-white">
              Upcoming Timeline Snapshot
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('schedule')}
              className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#10E86B] hover:underline"
            >
              Manage →
            </button>
          </div>
          <div className="mt-4 space-y-2">
            {overview.schedulePreview.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5 text-xs"
              >
                <span className="font-medium text-white">{s.title}</span>
                <span className="font-mono-tech text-[#9aa3b8]">
                  {s.time_label} • {s.venue}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Revisions */}
      <div className="glass-panel rounded-2xl border border-white/10 p-6">
        <div className="flex items-center justify-between">
          <h3 className="font-syne text-base font-bold text-white">
            Recent Publish Activity
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('revisions')}
            className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-[#C9A44C] hover:underline"
          >
            View All →
          </button>
        </div>
        <div className="mt-4 space-y-2">
          {overview.recentRevisions.length === 0 ? (
            <p className="text-xs text-[#9aa3b8]">No publish revisions recorded yet.</p>
          ) : (
            overview.recentRevisions.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-2.5 text-xs"
              >
                <span className="text-white/90">{r.summary}</span>
                <span className="font-mono-tech text-[#9aa3b8]">
                  by {r.created_by} • {r.created_at}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
