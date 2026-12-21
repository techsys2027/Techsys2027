import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CalendarClock,
  ExternalLink,
  Eye,
  FileEdit,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  Layers,
  LogOut,
  Palette,
  Rocket,
  RotateCcw,
  Save,
  Ticket,
} from 'lucide-react';
import type {
  AdminOverview,
  EventItem,
  MediaAsset,
  PortalMessage,
  RegistrationItem,
  RevisionItem,
  ScheduleItem,
  ScoreSheetItem,
  SiteConfig,
} from '../types';
import { apiRequest } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../components/Toast';
import { OverviewTab } from '../components/admin/OverviewTab';
import { EventsTab } from '../components/admin/EventsTab';
import { ScheduleTab } from '../components/admin/ScheduleTab';
import { ContentTab } from '../components/admin/ContentTab';
import { ThemeMediaTab } from '../components/admin/ThemeMediaTab';
import { RevisionsTab } from '../components/admin/RevisionsTab';
import { RegistrationsTab } from '../components/admin/RegistrationsTab';
import { ScoreSheetsTab } from '../components/admin/ScoreSheetsTab';

type TabKey = 'overview' | 'registrations' | 'scores' | 'events' | 'schedule' | 'content' | 'theme' | 'revisions';

const TABS: Array<{ key: TabKey; label: string; icon: typeof LayoutDashboard }> = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'registrations', label: 'Registrations & QR', icon: Ticket },
  { key: 'scores', label: 'Score Sheets & Inbox', icon: FileSpreadsheet },
  { key: 'events', label: 'Events', icon: Layers },
  { key: 'schedule', label: 'Schedule', icon: CalendarClock },
  { key: 'content', label: 'Content & Timer', icon: FileEdit },
  { key: 'theme', label: 'Theme & Media', icon: Palette },
  { key: 'revisions', label: 'Revisions', icon: History },
];

export function AdminDashboard() {
  const { admin, logout } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();

  const [tab, setTab] = useState<TabKey>('overview');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [schedule, setSchedule] = useState<ScheduleItem[]>([]);
  const [media, setMedia] = useState<MediaAsset[]>([]);
  const [registrations, setRegistrations] = useState<RegistrationItem[]>([]);
  const [scoreSheets, setScoreSheets] = useState<ScoreSheetItem[]>([]);
  const [messages, setMessages] = useState<PortalMessage[]>([]);
  const [revisions, setRevisions] = useState<RevisionItem[]>([]);
  const [draftConfig, setDraftConfig] = useState<SiteConfig | null>(null);
  const [hasUnpublished, setHasUnpublished] = useState(false);
  const [localDirty, setLocalDirty] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [ov, ev, sc, st, md, rv, rg, ss, msg] = await Promise.all([
        apiRequest<AdminOverview>('/api/admin/overview'),
        apiRequest<{ events: EventItem[] }>('/api/admin/events'),
        apiRequest<{ schedule: ScheduleItem[] }>('/api/admin/schedule'),
        apiRequest<{
          draftConfig: SiteConfig;
          hasUnpublishedChanges: boolean;
        }>('/api/admin/settings'),
        apiRequest<{ media: MediaAsset[] }>('/api/admin/media'),
        apiRequest<{ revisions: RevisionItem[] }>('/api/admin/revisions'),
        apiRequest<{ registrations: RegistrationItem[] }>('/api/admin/registrations'),
        apiRequest<{ scoreSheets: ScoreSheetItem[] }>('/api/portal/score-sheets'),
        apiRequest<{ messages: PortalMessage[] }>('/api/portal/messages'),
      ]);
      setOverview(ov);
      setEvents(ev.events);
      setSchedule(sc.schedule);
      setDraftConfig(st.draftConfig);
      setHasUnpublished(st.hasUnpublishedChanges);
      setMedia(md.media);
      setRevisions(rv.revisions);
      setRegistrations(rg.registrations);
      setScoreSheets(ss.scoreSheets);
      setMessages(msg.messages);
      setLocalDirty(false);
    } catch (err: any) {
      if (err?.status === 401) {
        navigate('/admin/login', { replace: true });
      } else {
        push(err?.message || 'Failed to load CMS data', 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [navigate, push]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleDraftChange = (next: SiteConfig) => {
    setDraftConfig(next);
    setLocalDirty(true);
  };

  const handleSaveDraft = async () => {
    if (!draftConfig) return;
    setSavingDraft(true);
    try {
      await apiRequest('/api/admin/settings/draft', {
        method: 'PUT',
        body: JSON.stringify({ config: draftConfig }),
      });
      setLocalDirty(false);
      setHasUnpublished(true);
      push('Draft saved securely', 'success');
      const ov = await apiRequest<AdminOverview>('/api/admin/overview');
      setOverview(ov);
    } catch (err: any) {
      push(err?.message || 'Failed to save draft', 'error');
    } finally {
      setSavingDraft(false);
    }
  };

  const handlePublish = async () => {
    if (!draftConfig) return;
    setPublishing(true);
    try {
      await apiRequest('/api/admin/settings/publish', {
        method: 'POST',
        body: JSON.stringify({
          config: draftConfig,
          summary: `Published update via ${tab}`,
        }),
      });
      push('Changes published live to TECHSYS\'27!', 'success');
      await loadAll();
    } catch (err: any) {
      push(err?.message || 'Publish failed', 'error');
    } finally {
      setPublishing(false);
    }
  };

  const handleDiscardDraft = async () => {
    try {
      const res = await apiRequest<{ draftConfig: SiteConfig }>(
        '/api/admin/settings/discard-draft',
        { method: 'POST' }
      );
      setDraftConfig(res.draftConfig);
      setLocalDirty(false);
      setHasUnpublished(false);
      push('Reverted draft to currently published version', 'info');
      const ov = await apiRequest<AdminOverview>('/api/admin/overview');
      setOverview(ov);
    } catch (err: any) {
      push(err?.message || 'Discard failed', 'error');
    }
  };

  const handleRestoreRevision = async (id: number) => {
    try {
      await apiRequest(`/api/admin/revisions/${id}/restore`, {
        method: 'POST',
      });
      push(`Restored revision #${id} live`, 'success');
      await loadAll();
    } catch (err: any) {
      push(err?.message || 'Restore failed', 'error');
    }
  };

  const handleLogout = async () => {
    await logout();
    push('Signed out of admin console', 'info');
    navigate('/admin/login', { replace: true });
  };

  const refreshEventsAndOverview = async () => {
    const [ev, ov] = await Promise.all([
      apiRequest<{ events: EventItem[] }>('/api/admin/events'),
      apiRequest<AdminOverview>('/api/admin/overview'),
    ]);
    setEvents(ev.events);
    setOverview(ov);
  };

  const refreshScheduleAndOverview = async () => {
    const [sc, ov] = await Promise.all([
      apiRequest<{ schedule: ScheduleItem[] }>('/api/admin/schedule'),
      apiRequest<AdminOverview>('/api/admin/overview'),
    ]);
    setSchedule(sc.schedule);
    setOverview(ov);
  };

  const refreshRegistrationsAndOverview = async () => {
    const [rg, ov] = await Promise.all([
      apiRequest<{ registrations: RegistrationItem[] }>('/api/admin/registrations'),
      apiRequest<AdminOverview>('/api/admin/overview'),
    ]);
    setRegistrations(rg.registrations);
    setOverview(ov);
  };

  const refreshScoreSheetsAndInbox = async () => {
    const [ss, msg] = await Promise.all([
      apiRequest<{ scoreSheets: ScoreSheetItem[] }>('/api/portal/score-sheets'),
      apiRequest<{ messages: PortalMessage[] }>('/api/portal/messages'),
    ]);
    setScoreSheets(ss.scoreSheets);
    setMessages(msg.messages);
  };

  const refreshMediaAndOverview = async () => {
    const [md, ov] = await Promise.all([
      apiRequest<{ media: MediaAsset[] }>('/api/admin/media'),
      apiRequest<AdminOverview>('/api/admin/overview'),
    ]);
    setMedia(md.media);
    setOverview(ov);
  };

  if (loading || !draftConfig) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#000000] text-white">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-2 border-white/15 border-t-[#10E86B] border-r-[#C9A44C]" />
          <span className="font-mono-tech text-xs uppercase tracking-[0.24em] text-[#9aa3b8]">
            Booting CMS Console
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white">

      {/* Top Action Bar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#030604]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="font-display text-base font-black tracking-[0.14em] text-neon-gradient sm:text-lg"
            >
              TECHSYS'27
            </Link>
            <span className="rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-0.5 font-mono-tech text-[9px] uppercase tracking-[0.2em] text-[#10E86B]">
              CMS
            </span>
            {(localDirty || hasUnpublished) && (
              <span className="hidden rounded-full bg-[#C9A44C]/18 px-2.5 py-0.5 font-mono-tech text-[9px] font-semibold uppercase tracking-[0.16em] text-[#C9A44C] sm:inline">
                {localDirty ? 'Unsaved Edits' : 'Draft Pending'}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(tab === 'content' || tab === 'theme' || localDirty || hasUnpublished) && (
              <>
                {(localDirty || hasUnpublished) && (
                  <button
                    type="button"
                    onClick={handleDiscardDraft}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-xs text-white/75 transition hover:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Discard</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  disabled={savingDraft}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#10E86B]/40 bg-[#10E86B]/12 px-3.5 py-2 text-xs font-semibold text-[#10E86B] transition hover:bg-[#10E86B]/22 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingDraft ? 'Saving...' : 'Save Draft'}
                </button>
                <button
                  type="button"
                  onClick={handlePublish}
                  disabled={publishing}
                  className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition hover:brightness-110 disabled:opacity-50"
                  style={{
                    background: 'linear-gradient(120deg, #10E86B, #0B8A42, #C9A44C)',
                  }}
                >
                  <Rocket className="h-3.5 w-3.5" />
                  {publishing ? 'Publishing...' : 'Publish Live'}
                </button>
              </>
            )}

            <a
              href="/?preview=draft"
              target="_blank"
              rel="noopener noreferrer"
              title="Preview Draft"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-xs text-white/80 hover:text-white"
            >
              <Eye className="h-3.5 w-3.5 text-[#0B8A42]" />
              <span className="hidden md:inline">Preview</span>
            </a>

            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              title="Open Live Site"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-xs text-white/80 hover:text-white"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Live Site</span>
            </a>

            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#C9A44C]/30 bg-[#C9A44C]/10 px-3 py-2 text-xs text-[#C9A44C] transition hover:bg-[#C9A44C]/20"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <div className="relative z-10 mx-auto grid max-w-[1440px] gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
        {/* Sidebar */}
        <aside className="lg:col-span-3 xl:col-span-2">
          <div className="glass-panel sticky top-24 space-y-1.5 rounded-2xl border border-white/10 p-3">
            <div className="mb-3 border-b border-white/[0.08] px-3 pb-3">
              <div className="font-mono-tech text-[9px] uppercase tracking-[0.22em] text-[#9aa3b8]">
                Authenticated As
              </div>
              <div className="mt-1 truncate text-sm font-semibold text-white">
                {admin?.displayName || admin?.username}
              </div>
            </div>

            <div className="flex flex-wrap gap-1 lg:flex-col">
              {TABS.map((t) => {
                const Icon = t.icon;
                const active = tab === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setTab(t.key)}
                    className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-medium transition lg:w-full ${
                      active
                        ? 'border border-[#10E86B]/40 bg-gradient-to-r from-[#10E86B]/20 to-[#0B8A42]/15 text-white'
                        : 'border border-transparent text-[#9aa3b8] hover:bg-white/[0.05] hover:text-white'
                    }`}
                  >
                    <Icon
                      className="h-4 w-4 shrink-0"
                      style={{ color: active ? '#10E86B' : undefined }}
                    />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Active Panel */}
        <main className="lg:col-span-9 xl:col-span-10">
          {tab === 'overview' && (
            <OverviewTab
              overview={overview}
              onNavigate={(k) => setTab(k as TabKey)}
            />
          )}
          {tab === 'registrations' && (
            <RegistrationsTab
              registrations={registrations}
              config={draftConfig}
              onRefresh={refreshRegistrationsAndOverview}
              onQrUpdated={(nextCfg) => {
                setDraftConfig(nextCfg);
                setHasUnpublished(false);
                setLocalDirty(false);
              }}
            />
          )}
          {tab === 'scores' && (
            <ScoreSheetsTab
              scoreSheets={scoreSheets}
              messages={messages}
              canMarkDistributed
              canDelete
              defaultSenderName={admin?.displayName || 'Admin'}
              onRefresh={refreshScoreSheetsAndInbox}
            />
          )}
          {tab === 'events' && (
            <EventsTab events={events} onRefresh={refreshEventsAndOverview} />
          )}
          {tab === 'schedule' && (
            <ScheduleTab
              schedule={schedule}
              events={events}
              onRefresh={refreshScheduleAndOverview}
            />
          )}
          {tab === 'content' && (
            <ContentTab draft={draftConfig} onChange={handleDraftChange} />
          )}
          {tab === 'theme' && (
            <ThemeMediaTab
              draft={draftConfig}
              media={media}
              onChange={handleDraftChange}
              onRefreshMedia={refreshMediaAndOverview}
            />
          )}
          {tab === 'revisions' && (
            <RevisionsTab
              revisions={revisions}
              onRestore={handleRestoreRevision}
            />
          )}
        </main>
      </div>
    </div>
  );
}
