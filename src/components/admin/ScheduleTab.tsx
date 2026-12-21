import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Edit3, Plus, Trash2, X } from 'lucide-react';
import type { EventItem, ScheduleItem, SessionType } from '../../types';
import { apiRequest } from '../../lib/api';
import { useToast } from '../Toast';
import { ConfirmModal } from '../ConfirmModal';

interface ScheduleTabProps {
  schedule: ScheduleItem[];
  events: EventItem[];
  onRefresh: () => Promise<void>;
}

const EMPTY_SCHED = {
  title: '',
  time_label: '',
  venue: '',
  session_type: 'event' as SessionType,
  event_id: '' as string | number,
};

export function ScheduleTab({ schedule, events, onRefresh }: ScheduleTabProps) {
  const { push } = useToast();
  const [editing, setEditing] = useState<ScheduleItem | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(EMPTY_SCHED);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ScheduleItem | null>(null);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_SCHED);
    setCreating(true);
  };

  const openEdit = (item: ScheduleItem) => {
    setCreating(false);
    setEditing(item);
    setForm({
      title: item.title,
      time_label: item.time_label,
      venue: item.venue,
      session_type: item.session_type,
      event_id: item.event_id ?? '',
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      title: form.title.trim(),
      time_label: form.time_label.trim(),
      venue: form.venue.trim(),
      session_type: form.session_type,
      event_id: form.event_id ? Number(form.event_id) : null,
      sort_order: editing ? editing.sort_order : schedule.length + 1,
    };

    try {
      if (editing) {
        await apiRequest(`/api/admin/schedule/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        push('Schedule session updated', 'success');
      } else {
        await apiRequest('/api/admin/schedule', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        push('Schedule session added', 'success');
      }
      setCreating(false);
      setEditing(null);
      await onRefresh();
    } catch (err: any) {
      push(err?.message || 'Failed to save schedule item', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleMove = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= schedule.length) return;
    const ids = schedule.map((s) => s.id);
    [ids[idx], ids[target]] = [ids[target], ids[idx]];
    try {
      await apiRequest('/api/admin/schedule/reorder', {
        method: 'PUT',
        body: JSON.stringify({ ids }),
      });
      await onRefresh();
      push('Schedule reordered', 'success');
    } catch (err: any) {
      push(err?.message || 'Reorder failed', 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/admin/schedule/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      push('Session deleted', 'success');
      setDeleteTarget(null);
      await onRefresh();
    } catch (err: any) {
      push(err?.message || 'Delete failed', 'error');
    }
  };

  const inputCls =
    'w-full rounded-xl border border-white/12 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-white/30 outline-none focus:border-[#10E86B]/70';
  const labelCls =
    'font-mono-tech mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9aa3b8]';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-syne text-xl font-bold text-white">
            Schedule Management
          </h2>
          <p className="text-xs text-[#9aa3b8]">
            Manage timeline sessions, venues, timings, and display order.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition hover:brightness-110"
          style={{
            background: 'linear-gradient(120deg, #10E86B, #0B8A42, #C9A44C)',
          }}
        >
          <Plus className="h-4 w-4" />
          Add Session
        </button>
      </div>

      <div className="space-y-2.5">
        {schedule.map((item, idx) => (
          <div
            key={item.id}
            className="glass-panel flex flex-col justify-between gap-3 rounded-2xl border border-white/10 p-4 sm:flex-row sm:items-center"
          >
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono-tech w-36 text-xs font-semibold text-[#10E86B]">
                {item.time_label}
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-syne text-sm font-bold text-white">
                    {item.title}
                  </span>
                  <span className="rounded-full bg-white/[0.06] px-2 py-0.5 font-mono-tech text-[9px] uppercase tracking-[0.16em] text-[#b8c1d4]">
                    {item.session_type}
                  </span>
                </div>
                <div className="font-mono-tech mt-0.5 text-[11px] text-[#9aa3b8]">
                  Venue: {item.venue}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleMove(idx, -1)}
                disabled={idx === 0}
                className="rounded-lg border border-white/10 bg-white/[0.04] p-2 text-white/70 hover:bg-white/10 hover:text-white disabled:opacity-30"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleMove(idx, 1)}
                disabled={idx === schedule.length - 1}
                className="rounded-lg border border-white/10 bg-white/[0.04] p-2 text-white/70 hover:bg-white/10 hover:text-white disabled:opacity-30"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => openEdit(item)}
                className="rounded-lg border border-white/10 bg-white/[0.04] p-2 text-white/70 hover:bg-white/10 hover:text-white"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget(item)}
                className="rounded-lg border border-[#C9A44C]/25 bg-[#C9A44C]/10 p-2 text-[#C9A44C] hover:bg-[#C9A44C]/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {(creating || editing) && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={() => {
            setCreating(false);
            setEditing(null);
          }}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="glass-panel-strong w-full max-w-lg rounded-3xl border border-white/15 p-6 sm:p-7"
          >
            <div className="mb-5 flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-base font-bold tracking-wider text-white">
                {editing ? 'EDIT SESSION' : 'ADD SESSION'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setCreating(false);
                  setEditing(null);
                }}
                className="rounded-lg border border-white/12 p-1.5 text-white/70 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className={labelCls}>Session Name *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelCls}>Time Slot *</label>
                  <input
                    required
                    value={form.time_label}
                    onChange={(e) => setForm({ ...form, time_label: e.target.value })}
                    placeholder="11:00 AM–12:00 PM"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Venue *</label>
                  <input
                    required
                    value={form.venue}
                    onChange={(e) => setForm({ ...form, venue: e.target.value })}
                    placeholder="AAA Hall"
                    className={inputCls}
                  />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelCls}>Type</label>
                  <select
                    value={form.session_type}
                    onChange={(e) =>
                      setForm({ ...form, session_type: e.target.value as SessionType })
                    }
                    className={inputCls}
                  >
                    <option value="event" className="bg-[#050806]">Event</option>
                    <option value="ceremony" className="bg-[#050806]">Ceremony</option>
                    <option value="break" className="bg-[#050806]">Break</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Link to Event (Optional)</label>
                  <select
                    value={form.event_id}
                    onChange={(e) => setForm({ ...form, event_id: e.target.value })}
                    className={inputCls}
                  >
                    <option value="" className="bg-[#050806]">None</option>
                    {events.map((ev) => (
                      <option key={ev.id} value={ev.id} className="bg-[#050806]">
                        {ev.title}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3 border-t border-white/10 pt-4">
              <button
                type="button"
                onClick={() => {
                  setCreating(false);
                  setEditing(null);
                }}
                className="rounded-xl border border-white/12 px-4 py-2 text-xs text-white/75"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl px-5 py-2 text-xs font-bold uppercase tracking-[0.14em] text-white"
                style={{ background: 'linear-gradient(120deg, #10E86B, #0B8A42)' }}
              >
                {saving ? 'Saving...' : 'Save Session'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.title}"?`}
        description="This session will be removed from the public schedule immediately."
        confirmLabel="Delete Session"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
