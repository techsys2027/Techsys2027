import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FileSpreadsheet,
  LogOut,
  MessageSquare,
  Save,
  Settings,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import type {
  EventItem,
  EventTeamRegistration,
  PortalMessage,
  ScoreSheetItem,
} from '../types';
import { apiRequest } from '../lib/api';
import { encodeScoreSheetToBase64, formatBase64SizeKb } from '../lib/imageToBase64';
import { getEventLogoUrl } from '../lib/logos';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../components/Toast';

type PortalTab = 'teams' | 'scores' | 'settings' | 'messages';

export function EventPortalPage() {
  const { admin, logout } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();

  const [tab, setTab] = useState<PortalTab>('teams');
  const [loading, setLoading] = useState(true);
  const [event, setEvent] = useState<EventItem | null>(null);
  const [teams, setTeams] = useState<EventTeamRegistration[]>([]);
  const [scoreSheets, setScoreSheets] = useState<ScoreSheetItem[]>([]);
  const [messages, setMessages] = useState<PortalMessage[]>([]);

  // Event settings edit state
  const [editForm, setEditForm] = useState({
    description: '',
    participants: '',
    duration: '',
    timing: '',
    venue: '',
    rulesText: '',
    topicsText: '',
  });
  const [savingEvent, setSavingEvent] = useState(false);

  // Score sheet upload state
  const [submitterName, setSubmitterName] = useState('');
  const [winnerFirst, setWinnerFirst] = useState('');
  const [winnerSecond, setWinnerSecond] = useState('');
  const [winnerThird, setWinnerThird] = useState('');
  const [notes, setNotes] = useState('');
  const [encodedFile, setEncodedFile] = useState<{
    file_name: string;
    file_mime: string;
    file_base64: string;
  } | null>(null);
  const [encoding, setEncoding] = useState(false);
  const [uploadingSheet, setUploadingSheet] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [evRes, ssRes, msgRes] = await Promise.all([
        apiRequest<{ event: EventItem; teams: EventTeamRegistration[] }>('/api/portal/my-event'),
        apiRequest<{ scoreSheets: ScoreSheetItem[] }>('/api/portal/score-sheets'),
        apiRequest<{ messages: PortalMessage[] }>('/api/portal/messages'),
      ]);
      setEvent(evRes.event);
      setTeams(evRes.teams);
      setScoreSheets(ssRes.scoreSheets);
      setMessages(msgRes.messages);
      setEditForm({
        description: evRes.event.description,
        participants: evRes.event.participants,
        duration: evRes.event.duration,
        timing: evRes.event.timing,
        venue: evRes.event.venue,
        rulesText: (evRes.event.rules || []).join('\n'),
        topicsText: (evRes.event.topics || []).join('\n'),
      });
    } catch (err: any) {
      if (err?.status === 401) navigate('/admin/login', { replace: true });
      else push(err?.message || 'Failed to load event portal', 'error');
    } finally {
      setLoading(false);
    }
  }, [navigate, push]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!event) return;
    setSavingEvent(true);
    try {
      await apiRequest('/api/portal/my-event', {
        method: 'PUT',
        body: JSON.stringify({
          description: editForm.description.trim(),
          participants: editForm.participants.trim(),
          duration: editForm.duration.trim(),
          timing: editForm.timing.trim(),
          venue: editForm.venue.trim(),
          rules: editForm.rulesText.split('\n').map((r) => r.trim()).filter(Boolean),
          topics: editForm.topicsText.split('\n').map((t) => t.trim()).filter(Boolean),
        }),
      });
      push('Event details updated live!', 'success');
      await loadAll();
    } catch (err: any) {
      push(err?.message || 'Failed to update event', 'error');
    } finally {
      setSavingEvent(false);
    }
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEncoding(true);
    try {
      const encoded = await encodeScoreSheetToBase64(file);
      setEncodedFile(encoded);
      push(`Ready: ${encoded.file_name} (${formatBase64SizeKb(encoded.file_base64)})`, 'success');
    } catch (err: any) {
      push(err?.message || 'Could not process score sheet file', 'error');
    } finally {
      setEncoding(false);
      e.target.value = '';
    }
  };

  const handleUploadScoreSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submitterName.trim()) {
      push('Please enter the submitter name', 'error');
      return;
    }
    if (!encodedFile) {
      push('Please attach the score sheet file or photo', 'error');
      return;
    }
    setUploadingSheet(true);
    try {
      await apiRequest('/api/portal/score-sheets', {
        method: 'POST',
        body: JSON.stringify({
          submitter_name: submitterName.trim(),
          ...encodedFile,
          winner_first: winnerFirst.trim(),
          winner_second: winnerSecond.trim(),
          winner_third: winnerThird.trim(),
          notes: notes.trim(),
        }),
      });
      push('Score sheet uploaded & sent to Admin and Prize Distributor!', 'success');
      setSubmitterName('');
      setWinnerFirst('');
      setWinnerSecond('');
      setWinnerThird('');
      setNotes('');
      setEncodedFile(null);
      await loadAll();
    } catch (err: any) {
      push(err?.message || 'Upload failed', 'error');
    } finally {
      setUploadingSheet(false);
    }
  };

  const handleDeleteSheet = async (id: number) => {
    try {
      await apiRequest(`/api/portal/score-sheets/${id}`, { method: 'DELETE' });
      push('Score sheet deleted', 'info');
      await loadAll();
    } catch (err: any) {
      push(err?.message || 'Delete failed', 'error');
    }
  };

  if (loading || !event) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-black text-white">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/15 border-t-[#10E86B]" />
      </div>
    );
  }

  const logo = getEventLogoUrl(event.slug, event.title);
  const inputCls =
    'w-full rounded-xl border border-white/12 bg-black/60 px-3.5 py-2.5 text-sm text-white placeholder-white/30 outline-none focus:border-[#10E86B]/70';
  const labelCls =
    'font-mono-tech mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#98a69e]';

  return (
    <div className="min-h-screen bg-black text-white">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#040705]/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            {logo && (
              <img
                src={logo}
                alt={event.title}
                className="h-9 w-9 rounded-lg border border-white/15 bg-black object-contain p-0.5"
              />
            )}
            <div>
              <div className="font-mono-tech text-[9px] uppercase tracking-[0.2em] text-[#10E86B]">
                Event Control Module
              </div>
              <h1 className="font-doomsday text-base font-black tracking-wider text-white sm:text-lg">
                {event.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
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

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap gap-2 rounded-2xl border border-white/10 bg-white/[0.025] p-1.5">
          {[
            { k: 'teams', label: `Registered Teams (${teams.length})`, icon: Users },
            { k: 'scores', label: `Score Sheet (${scoreSheets.length})`, icon: FileSpreadsheet },
            { k: 'settings', label: 'Event Control', icon: Settings },
            { k: 'messages', label: `Messages (${messages.length})`, icon: MessageSquare },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.k;
            return (
              <button
                key={item.k}
                type="button"
                onClick={() => setTab(item.k as PortalTab)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                  active
                    ? 'border border-[#10E86B]/45 bg-[#10E86B]/18 text-white'
                    : 'border border-transparent text-[#98a69e] hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 text-[#10E86B]" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* ── TAB 1: REGISTERED TEAMS FOR THIS EVENT ── */}
        {tab === 'teams' && (
          <div className="space-y-3">
            {teams.length === 0 ? (
              <div className="glass-panel rounded-2xl border border-white/10 p-10 text-center text-sm text-[#98a69e]">
                No teams registered for {event.title} yet.
              </div>
            ) : (
              teams.map((t, idx) => (
                <div
                  key={`${t.registration_id}-${idx}`}
                  className="glass-panel rounded-2xl border border-white/10 p-4 sm:p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-tech text-xs font-bold text-[#10E86B]">
                        {t.pass_code}
                      </span>
                      <span className="font-syne text-sm font-bold text-white sm:text-base">
                        {t.college}
                      </span>
                      <span className="rounded-full bg-white/[0.06] px-2 py-0.5 font-mono-tech text-[9px] uppercase text-[#b8c4be]">
                        {t.status}
                      </span>
                    </div>
                    <span className="text-xs text-[#98a69e]">
                      {t.department}
                      {t.staff_name ? ` • Staff: ${t.staff_name} (${t.staff_phone})` : ''}
                    </span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {t.members.map((m, i) => (
                      <span
                        key={i}
                        className="rounded-lg border border-[#10E86B]/30 bg-[#10E86B]/10 px-3 py-1.5 text-xs text-white"
                      >
                        {m.name} {m.class_name ? <span className="text-[#98a69e]">({m.class_name})</span> : null}
                      </span>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* ── TAB 2: SCORE SHEET UPLOAD (AUTO-NOTIFIES ADMIN + PRIZE DISTRIBUTOR) ── */}
        {tab === 'scores' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleUploadScoreSheet}
              className="glass-panel space-y-4 rounded-2xl border border-[#10E86B]/30 p-5 sm:p-6 lg:col-span-7"
            >
              <div>
                <h2 className="font-syne text-lg font-bold text-white">
                  Upload Score Sheet &amp; Winners
                </h2>
                <p className="text-xs text-[#9aa3b8]">
                  Submitting automatically sends the score sheet, submitter name, and winner details to <strong className="text-[#10E86B]">Admin</strong> and <strong className="text-[#C9A44C]">Prize Distributor</strong>.
                </p>
              </div>

              <div>
                <label className={labelCls}>Submitter Name * (Who is submitting)</label>
                <input
                  required
                  value={submitterName}
                  onChange={(e) => setSubmitterName(e.target.value)}
                  placeholder="Enter your full name"
                  className={inputCls}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className={labelCls}>1st Place Winner</label>
                  <input
                    value={winnerFirst}
                    onChange={(e) => setWinnerFirst(e.target.value)}
                    placeholder="College / Names"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>2nd Place Winner</label>
                  <input
                    value={winnerSecond}
                    onChange={(e) => setWinnerSecond(e.target.value)}
                    placeholder="College / Names"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>3rd Place Winner</label>
                  <input
                    value={winnerThird}
                    onChange={(e) => setWinnerThird(e.target.value)}
                    placeholder="College / Names"
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label className={labelCls}>Score Sheet File * (Image, PDF, or CSV)</label>
                {encodedFile ? (
                  <div className="flex items-center justify-between rounded-xl border border-[#10E86B]/45 bg-[#10E86B]/10 px-4 py-3 text-xs">
                    <div>
                      <div className="font-semibold text-white">{encodedFile.file_name}</div>
                      <div className="text-[#98a69e]">
                        Base64 ready • {formatBase64SizeKb(encodedFile.file_base64)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEncodedFile(null)}
                      className="text-[#C9A44C] hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/20 bg-black/50 px-4 py-7 text-center hover:border-[#10E86B]/60">
                    <Upload className="h-6 w-6 text-[#10E86B]" />
                    <span className="text-xs font-medium text-white">
                      {encoding ? 'Processing score sheet...' : 'Choose Score Sheet Photo or PDF/CSV'}
                    </span>
                    <span className="text-[10px] text-[#98a69e]">
                      Stored as base64 in Firebase Firestore
                    </span>
                    <input
                      type="file"
                      accept="image/*,.pdf,.csv"
                      onChange={handleFilePick}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              <div>
                <label className={labelCls}>Notes / Message to Admin &amp; Prize Distributor</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional remarks about tie-breaker or certificate names..."
                  className={inputCls}
                />
              </div>

              <button
                type="submit"
                disabled={uploadingSheet || encoding}
                className="flex w-full items-center justify-center gap-2 rounded-xl py-3 text-xs font-bold uppercase tracking-[0.14em] text-black disabled:opacity-55"
                style={{ background: 'linear-gradient(120deg, #10E86B, #C9A44C)' }}
              >
                <FileSpreadsheet className="h-4 w-4" />
                {uploadingSheet ? 'Submitting...' : 'Submit Score Sheet & Notify'}
              </button>
            </form>

            <div className="space-y-3 lg:col-span-5">
              <h3 className="font-syne text-sm font-bold text-white">
                Previously Uploaded ({scoreSheets.length})
              </h3>
              {scoreSheets.length === 0 ? (
                <div className="glass-panel rounded-2xl border border-white/10 p-6 text-center text-xs text-[#98a69e]">
                  No uploads yet for {event.title}.
                </div>
              ) : (
                scoreSheets.map((s) => (
                  <div
                    key={s.id}
                    className="glass-panel rounded-2xl border border-white/10 p-4 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-white">{s.file_name}</div>
                        <div className="mt-0.5 text-[#10E86B]">
                          By: {s.submitter_name}
                        </div>
                        <div className="mt-0.5 font-mono-tech text-[10px] text-[#98a69e]">
                          {s.created_at} • Prize: {s.prize_status}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteSheet(s.id)}
                        className="rounded-lg border border-[#C9A44C]/30 bg-[#C9A44C]/10 p-1.5 text-[#C9A44C]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ── TAB 3: FULL CONTROL OVER OWN EVENT ── */}
        {tab === 'settings' && (
          <form
            onSubmit={handleSaveEvent}
            className="glass-panel space-y-4 rounded-2xl border border-white/10 p-5 sm:p-6"
          >
            <h2 className="font-syne text-lg font-bold text-white">
              Edit {event.title} Details
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Participants Label</label>
                <input
                  value={editForm.participants}
                  onChange={(e) => setEditForm({ ...editForm, participants: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Duration</label>
                <input
                  value={editForm.duration}
                  onChange={(e) => setEditForm({ ...editForm, duration: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Timing</label>
                <input
                  value={editForm.timing}
                  onChange={(e) => setEditForm({ ...editForm, timing: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Venue</label>
                <input
                  value={editForm.venue}
                  onChange={(e) => setEditForm({ ...editForm, venue: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Description</label>
                <textarea
                  rows={3}
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Rules (one per line)</label>
                <textarea
                  rows={5}
                  value={editForm.rulesText}
                  onChange={(e) => setEditForm({ ...editForm, rulesText: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Topics (optional, one per line)</label>
                <textarea
                  rows={3}
                  value={editForm.topicsText}
                  onChange={(e) => setEditForm({ ...editForm, topicsText: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingEvent}
                className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-black"
                style={{ background: 'linear-gradient(120deg, #10E86B, #C9A44C)' }}
              >
                <Save className="h-3.5 w-3.5" />
                {savingEvent ? 'Saving...' : 'Save Event Live'}
              </button>
            </div>
          </form>
        )}

        {/* ── TAB 4: MESSAGES ── */}
        {tab === 'messages' && (
          <div className="glass-panel space-y-3 rounded-2xl border border-white/10 p-5">
            <h2 className="font-syne text-lg font-bold text-white">
              Messages ({messages.length})
            </h2>
            {messages.length === 0 ? (
              <p className="text-xs text-[#98a69e]">No messages yet.</p>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-white/10 bg-black/45 p-3.5 text-xs"
                >
                  <div className="flex justify-between gap-2">
                    <span className="font-semibold text-white">{m.subject}</span>
                    <span className="font-mono-tech text-[10px] text-[#98a69e]">
                      {m.created_at}
                    </span>
                  </div>
                  <p className="mt-1 text-[#cfd8d3]">{m.body}</p>
                  <div className="mt-1 font-mono-tech text-[10px] text-[#10E86B]">
                    From: {m.sender_name} (@{m.from_username})
                  </div>
                </div>
              ))
            )}
            <p className="pt-2 text-[11px] text-[#98a69e]">
              Signed in as {admin?.displayName} (@{admin?.username})
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
