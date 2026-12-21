import React, { useState } from 'react';
import {
  Award,
  Bell,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  MailCheck,
  Send,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import type { PortalMessage, ScoreSheetItem } from '../../types';
import { apiRequest } from '../../lib/api';
import { useToast } from '../Toast';
import { ConfirmModal } from '../ConfirmModal';

interface ScoreSheetsTabProps {
  scoreSheets: ScoreSheetItem[];
  messages: PortalMessage[];
  canMarkDistributed?: boolean;
  canDelete?: boolean;
  defaultSenderName?: string;
  onRefresh: () => Promise<void>;
}

function downloadBase64File(item: ScoreSheetItem) {
  const a = document.createElement('a');
  a.href = item.file_base64;
  a.download = item.file_name || `${item.event_slug}-scoresheet`;
  a.click();
}

export function ScoreSheetsTab({
  scoreSheets,
  messages,
  canMarkDistributed = true,
  canDelete = false,
  defaultSenderName = 'Admin',
  onRefresh,
}: ScoreSheetsTabProps) {
  const { push } = useToast();
  const [preview, setPreview] = useState<ScoreSheetItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ScoreSheetItem | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  // Quick compose message
  const [toRole, setToRole] = useState<'super_admin' | 'prize_distributor' | 'registration' | 'all'>('all');
  const [senderName, setSenderName] = useState(defaultSenderName);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);

  const handleTogglePrize = async (sheet: ScoreSheetItem) => {
    const nextStatus = sheet.prize_status === 'distributed' ? 'pending' : 'distributed';
    setBusyId(sheet.id);
    try {
      await apiRequest(`/api/portal/score-sheets/${sheet.id}/prize-status`, {
        method: 'PATCH',
        body: JSON.stringify({ prize_status: nextStatus }),
      });
      push(
        nextStatus === 'distributed'
          ? `Prizes marked distributed for ${sheet.event_title}`
          : `Prize status reset to pending`,
        'success'
      );
      await onRefresh();
    } catch (err: any) {
      push(err?.message || 'Failed to update prize status', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkRead = async (msgId: number) => {
    try {
      await apiRequest(`/api/portal/messages/${msgId}/read`, { method: 'PATCH' });
      await onRefresh();
    } catch {}
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !body.trim() || !senderName.trim()) return;
    setSending(true);
    try {
      await apiRequest('/api/portal/messages', {
        method: 'POST',
        body: JSON.stringify({
          to_role: toRole,
          sender_name: senderName.trim(),
          subject: subject.trim(),
          body: body.trim(),
        }),
      });
      push('Message sent successfully', 'success');
      setSubject('');
      setBody('');
      await onRefresh();
    } catch (err: any) {
      push(err?.message || 'Failed to send message', 'error');
    } finally {
      setSending(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/portal/score-sheets/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      push(`Deleted score sheet #${deleteTarget.id}`, 'success');
      setDeleteTarget(null);
      await onRefresh();
    } catch (err: any) {
      push(err?.message || 'Delete failed', 'error');
    }
  };

  const unreadCount = messages.filter((m) => !m.is_read).length;
  const inputCls =
    'w-full rounded-xl border border-white/12 bg-black/60 px-3.5 py-2.5 text-sm text-white placeholder-white/30 outline-none focus:border-[#10E86B]/70';

  return (
    <div className="space-y-6">
      {/* ── SUBMITTED SCORE SHEETS ── */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-syne text-xl font-bold text-white">
              Submitted Score Sheets ({scoreSheets.length})
            </h2>
            <p className="text-xs text-[#9aa3b8]">
              Results uploaded by event coordinators are delivered here automatically with submitter name and winner positions.
            </p>
          </div>
        </div>

        {scoreSheets.length === 0 ? (
          <div className="glass-panel rounded-2xl border border-white/10 p-10 text-center text-sm text-[#98a69e]">
            No score sheets submitted yet. Once an event coordinator uploads one, it appears here immediately.
          </div>
        ) : (
          <div className="space-y-3">
            {scoreSheets.map((s) => {
              const isImg = s.file_mime.startsWith('image/');
              const distributed = s.prize_status === 'distributed';
              return (
                <div
                  key={s.id}
                  className="glass-panel flex flex-col gap-4 rounded-2xl border border-white/10 p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5"
                >
                  <div className="flex min-w-0 items-start gap-4">
                    <button
                      type="button"
                      onClick={() => (isImg ? setPreview(s) : downloadBase64File(s))}
                      className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-black/70 text-[#10E86B]"
                      title={isImg ? 'Preview score sheet' : 'Download score sheet'}
                    >
                      {isImg ? (
                        <img
                          src={s.file_base64}
                          alt={s.file_name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <FileText className="h-7 w-7" />
                      )}
                    </button>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-doomsday text-sm font-black tracking-wider text-white sm:text-base">
                          {s.event_title}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono-tech text-[9px] font-semibold uppercase tracking-[0.14em] ${
                            distributed
                              ? 'bg-[#10E86B]/20 text-[#10E86B]'
                              : 'bg-[#C9A44C]/20 text-[#C9A44C]'
                          }`}
                        >
                          {distributed ? 'Prizes Distributed' : 'Pending Prize'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#dce5e0]">
                        Submitted by: <strong className="text-[#10E86B]">{s.submitter_name}</strong>{' '}
                        <span className="text-[#98a69e]">
                          (@{s.submitted_by_username} • {s.created_at} UTC)
                        </span>
                      </p>
                      <p className="font-mono-tech mt-0.5 truncate text-[11px] text-[#98a69e]">
                        File: {s.file_name}
                      </p>

                      {(s.winner_first || s.winner_second || s.winner_third) && (
                        <div className="mt-2.5 flex flex-wrap gap-2 text-xs">
                          {s.winner_first && (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-[#C9A44C]/40 bg-[#C9A44C]/12 px-2.5 py-1 text-[#f0d899]">
                              <Trophy className="h-3 w-3" /> 1st: {s.winner_first}
                            </span>
                          )}
                          {s.winner_second && (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[#e6efea]">
                              <Award className="h-3 w-3" /> 2nd: {s.winner_second}
                            </span>
                          )}
                          {s.winner_third && (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-[#0E9F4E]/40 bg-[#0E9F4E]/15 px-2.5 py-1 text-[#9ce5b8]">
                              <Award className="h-3 w-3" /> 3rd: {s.winner_third}
                            </span>
                          )}
                        </div>
                      )}
                      {s.notes && (
                        <p className="mt-2 text-xs italic text-[#b8c4be]">
                          &ldquo;{s.notes}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                    {isImg && (
                      <button
                        type="button"
                        onClick={() => setPreview(s)}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-2 text-[11px] text-white hover:bg-white/10"
                      >
                        <Eye className="h-3.5 w-3.5 text-[#10E86B]" />
                        View
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => downloadBase64File(s)}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/[0.04] px-2.5 py-2 text-[11px] text-white hover:bg-white/10"
                    >
                      <Download className="h-3.5 w-3.5 text-[#C9A44C]" />
                      Download
                    </button>
                    {canMarkDistributed && (
                      <button
                        type="button"
                        disabled={busyId === s.id}
                        onClick={() => handleTogglePrize(s)}
                        className={`inline-flex items-center gap-1 rounded-lg px-3 py-2 text-[11px] font-semibold transition ${
                          distributed
                            ? 'border border-white/15 bg-white/[0.05] text-[#b8c4be]'
                            : 'text-black hover:brightness-110'
                        }`}
                        style={
                          distributed
                            ? undefined
                            : { background: 'linear-gradient(120deg, #10E86B, #C9A44C)' }
                        }
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {distributed ? 'Undo Distributed' : 'Mark Distributed'}
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(s)}
                        className="rounded-lg border border-[#C9A44C]/30 bg-[#C9A44C]/10 p-2 text-[#C9A44C] hover:bg-[#C9A44C]/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── MESSAGES & NOTIFICATIONS INBOX ── */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="glass-panel space-y-4 rounded-2xl border border-white/10 p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-syne text-base font-bold text-white">
              <Bell className="h-4 w-4 text-[#10E86B]" />
              Notifications &amp; Messages
            </h3>
            {unreadCount > 0 && (
              <span className="rounded-full bg-[#C9A44C]/20 px-2.5 py-0.5 font-mono-tech text-[10px] font-semibold text-[#C9A44C]">
                {unreadCount} unread
              </span>
            )}
          </div>
          {messages.length === 0 ? (
            <p className="text-xs text-[#98a69e]">No messages yet.</p>
          ) : (
            <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl border p-3.5 text-xs ${
                    m.is_read
                      ? 'border-white/[0.07] bg-black/35'
                      : 'border-[#10E86B]/40 bg-[#10E86B]/[0.06]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-white">{m.subject}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tech text-[10px] text-[#98a69e]">
                        {m.created_at}
                      </span>
                      {!m.is_read && (
                        <button
                          type="button"
                          onClick={() => handleMarkRead(m.id)}
                          className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-0.5 text-[10px] text-[#10E86B] hover:bg-white/20"
                        >
                          <MailCheck className="h-3 w-3" /> Read
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="mt-1.5 leading-relaxed text-[#cfd8d3]">{m.body}</p>
                  <div className="mt-1.5 font-mono-tech text-[10px] text-[#98a69e]">
                    From: {m.sender_name} (@{m.from_username})
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <form
          onSubmit={handleSendMessage}
          className="glass-panel space-y-3 rounded-2xl border border-white/10 p-5 lg:col-span-5"
        >
          <h3 className="flex items-center gap-2 font-syne text-base font-bold text-white">
            <Send className="h-4 w-4 text-[#C9A44C]" />
            Send Update Message
          </h3>
          <div>
            <label className="font-mono-tech mb-1 block text-[10px] uppercase text-[#98a69e]">
              Recipient
            </label>
            <select
              value={toRole}
              onChange={(e) => setToRole(e.target.value as any)}
              className={inputCls}
            >
              <option value="all" className="bg-[#050806]">All Modules</option>
              <option value="super_admin" className="bg-[#050806]">Admin</option>
              <option value="prize_distributor" className="bg-[#050806]">Prize Distributor</option>
              <option value="registration" className="bg-[#050806]">Registration Desk</option>
            </select>
          </div>
          <div>
            <label className="font-mono-tech mb-1 block text-[10px] uppercase text-[#98a69e]">
              Your Name *
            </label>
            <input
              required
              value={senderName}
              onChange={(e) => setSenderName(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label className="font-mono-tech mb-1 block text-[10px] uppercase text-[#98a69e]">
              Subject *
            </label>
            <input
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Announcement / Update"
              className={inputCls}
            />
          </div>
          <div>
            <label className="font-mono-tech mb-1 block text-[10px] uppercase text-[#98a69e]">
              Message *
            </label>
            <textarea
              required
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className={inputCls}
            />
          </div>
          <button
            type="submit"
            disabled={sending}
            className="flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-black disabled:opacity-50"
            style={{ background: 'linear-gradient(120deg, #10E86B, #C9A44C)' }}
          >
            <Send className="h-3.5 w-3.5" />
            {sending ? 'Sending...' : 'Send Message'}
          </button>
        </form>
      </div>

      {/* Image Preview Modal */}
      {preview && (
        <div
          className="fixed inset-0 z-[260] flex items-center justify-center bg-black/90 p-4 backdrop-blur-md"
          onClick={() => setPreview(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-panel-strong w-full max-w-3xl rounded-3xl border border-white/15 p-5"
          >
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <div className="font-mono-tech text-[10px] uppercase text-[#10E86B]">
                  {preview.event_title} • Submitted by {preview.submitter_name}
                </div>
                <div className="font-syne text-base font-bold text-white">
                  {preview.file_name}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="rounded-lg border border-white/12 p-1.5 text-white/75"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={preview.file_base64}
              alt={preview.file_name}
              className="mx-auto max-h-[68vh] rounded-2xl border border-white/10 object-contain"
            />
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete score sheet for ${deleteTarget?.event_title}?`}
        description="This removes the uploaded score sheet file from Firebase Firestore."
        confirmLabel="Delete Score Sheet"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
