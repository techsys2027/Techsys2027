import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { EventItem } from '../../types';
import { apiRequest } from '../../lib/api';
import { EVENT_ICON_OPTIONS, getEventIcon } from '../../lib/icons';
import { useToast } from '../Toast';
import { ConfirmModal } from '../ConfirmModal';

interface EventsTabProps {
  events: EventItem[];
  onRefresh: () => Promise<void>;
}

const EMPTY_FORM = {
  title: '',
  slug: '',
  category: '',
  description: '',
  rulesText: '',
  topicsText: '',
  participants: '2 Participants / Team',
  duration: '1 Hour',
  timing: '11:00 AM – 12:00 PM',
  venue: '',
  registration_info: '',
  submission_deadline: '',
  submission_email: '',
  banner_url: '',
  icon_key: 'cpu',
  accent_color: '#10E86B',
  is_published: true,
};

export function EventsTab({ events, onRefresh }: EventsTabProps) {
  const { push } = useToast();
  const [editing, setEditing] = useState<EventItem | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setCreating(true);
  };

  const openEdit = (ev: EventItem) => {
    setCreating(false);
    setEditing(ev);
    setForm({
      title: ev.title,
      slug: ev.slug,
      category: ev.category,
      description: ev.description,
      rulesText: (ev.rules || []).join('\n'),
      topicsText: (ev.topics || []).join('\n'),
      participants: ev.participants,
      duration: ev.duration,
      timing: ev.timing,
      venue: ev.venue,
      registration_info: ev.registration_info || '',
      submission_deadline: ev.submission_deadline || '',
      submission_email: ev.submission_email || '',
      banner_url: ev.banner_url || '',
      icon_key: ev.icon_key || 'cpu',
      accent_color: ev.accent_color || '#10E86B',
      is_published: ev.is_published,
    });
  };

  const closeModal = () => {
    setCreating(false);
    setEditing(null);
  };

  const handleUploadBanner = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('label', `${form.title || 'Event'} Banner`);
      const res = await apiRequest<{ asset: { url: string } }>('/api/admin/media/upload', {
        method: 'POST',
        body: fd,
      });
      setForm((prev) => ({ ...prev, banner_url: res.asset.url }));
      push('Banner uploaded successfully', 'success');
    } catch (err: any) {
      push(err?.message || 'Banner upload failed', 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      title: form.title.trim(),
      slug: form.slug.trim() || undefined,
      category: form.category.trim(),
      description: form.description.trim(),
      rules: form.rulesText
        .split('\n')
        .map((r) => r.trim())
        .filter(Boolean),
      topics: form.topicsText
        .split('\n')
        .map((t) => t.trim())
        .filter(Boolean),
      participants: form.participants.trim(),
      duration: form.duration.trim(),
      timing: form.timing.trim(),
      venue: form.venue.trim(),
      registration_info: form.registration_info.trim(),
      submission_deadline: form.submission_deadline.trim() || null,
      submission_email: form.submission_email.trim() || null,
      banner_url: form.banner_url.trim() || null,
      icon_key: form.icon_key,
      accent_color: form.accent_color,
      sort_order: editing ? editing.sort_order : events.length + 1,
      is_published: form.is_published,
    };

    try {
      if (editing) {
        await apiRequest(`/api/admin/events/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        push(`Updated "${payload.title}"`, 'success');
      } else {
        await apiRequest('/api/admin/events', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        push(`Created "${payload.title}"`, 'success');
      }
      await onRefresh();
      closeModal();
    } catch (err: any) {
      push(err?.message || 'Failed to save event', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (ev: EventItem) => {
    try {
      await apiRequest(`/api/admin/events/${ev.id}/publish`, {
        method: 'PATCH',
        body: JSON.stringify({ is_published: !ev.is_published }),
      });
      push(
        ev.is_published ? `"${ev.title}" hidden from public site` : `"${ev.title}" published live`,
        'success'
      );
      await onRefresh();
    } catch (err: any) {
      push(err?.message || 'Failed to update status', 'error');
    }
  };

  const handleMove = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= events.length) return;
    const ids = events.map((e) => e.id);
    [ids[idx], ids[target]] = [ids[target], ids[idx]];
    try {
      await apiRequest('/api/admin/events/reorder', {
        method: 'PUT',
        body: JSON.stringify({ ids }),
      });
      await onRefresh();
      push('Event order updated', 'success');
    } catch (err: any) {
      push(err?.message || 'Failed to reorder events', 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/admin/events/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      push(`Deleted "${deleteTarget.title}"`, 'success');
      setDeleteTarget(null);
      await onRefresh();
    } catch (err: any) {
      push(err?.message || 'Delete failed', 'error');
    }
  };

  const inputCls =
    'w-full rounded-xl border border-white/12 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-white/30 outline-none transition focus:border-[#10E86B]/70';
  const labelCls =
    'font-mono-tech mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9aa3b8]';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-syne text-xl font-bold text-white">Event Management</h2>
          <p className="text-xs text-[#9aa3b8]">
            Changes save immediately to the database and reflect live on the public site.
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
          Add New Event
        </button>
      </div>

      <div className="space-y-3">
        {events.map((ev, idx) => {
          const Icon = getEventIcon(ev.icon_key);
          return (
            <div
              key={ev.id}
              className="glass-panel flex flex-col justify-between gap-4 rounded-2xl border border-white/10 p-4 sm:flex-row sm:items-center sm:p-5"
            >
              <div className="flex items-start gap-3.5">
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
                  style={{
                    borderColor: `${ev.accent_color}55`,
                    backgroundColor: `${ev.accent_color}1A`,
                    color: ev.accent_color,
                  }}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-sm font-bold tracking-wider text-white sm:text-base">
                      {ev.title}
                    </span>
                    <span className="rounded-full border border-white/12 bg-white/[0.04] px-2 py-0.5 font-mono-tech text-[9px] uppercase tracking-[0.16em] text-[#b8c1d4]">
                      {ev.category}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono-tech text-[9px] font-semibold uppercase tracking-[0.14em] ${
                        ev.is_published
                          ? 'bg-[#10E86B]/15 text-[#10E86B]'
                          : 'bg-[#C9A44C]/15 text-[#C9A44C]'
                      }`}
                    >
                      {ev.is_published ? 'Published' : 'Hidden'}
                    </span>
                  </div>
                  <p className="mt-1 font-mono-tech text-[11px] text-[#9aa3b8]">
                    {ev.timing} • {ev.venue} • {ev.participants} • {ev.rules.length} rules
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleMove(idx, -1)}
                  disabled={idx === 0}
                  title="Move up"
                  className="rounded-lg border border-white/10 bg-white/[0.04] p-2 text-white/70 transition hover:bg-white/10 hover:text-white disabled:opacity-30"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleMove(idx, 1)}
                  disabled={idx === events.length - 1}
                  title="Move down"
                  className="rounded-lg border border-white/10 bg-white/[0.04] p-2 text-white/70 transition hover:bg-white/10 hover:text-white disabled:opacity-30"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleTogglePublish(ev)}
                  title={ev.is_published ? 'Unpublish' : 'Publish'}
                  className="rounded-lg border border-white/10 bg-white/[0.04] p-2 text-white/70 transition hover:bg-white/10 hover:text-white"
                >
                  {ev.is_published ? (
                    <Eye className="h-3.5 w-3.5 text-[#10E86B]" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5 text-[#C9A44C]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(ev)}
                  title="Edit event"
                  className="rounded-lg border border-white/10 bg-white/[0.04] p-2 text-white/70 transition hover:bg-white/10 hover:text-white"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(ev)}
                  title="Delete event"
                  className="rounded-lg border border-[#C9A44C]/25 bg-[#C9A44C]/10 p-2 text-[#C9A44C] transition hover:bg-[#C9A44C]/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add/Edit Event Modal */}
      {(creating || editing) && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 p-3 backdrop-blur-md sm:p-6"
          onClick={closeModal}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="glass-panel-strong max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-white/15 p-6 sm:p-8"
          >
            <div className="mb-6 flex items-center justify-between border-b border-white/10 pb-4">
              <h3 className="font-display text-lg font-bold tracking-wider text-white">
                {editing ? `EDIT ${editing.title}` : 'CREATE NEW EVENT'}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg border border-white/12 p-1.5 text-white/70 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Event Title *</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Category *</label>
                <input
                  required
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Participants / Team Limit *</label>
                <input
                  required
                  value={form.participants}
                  onChange={(e) => setForm({ ...form, participants: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Duration *</label>
                <input
                  required
                  value={form.duration}
                  onChange={(e) => setForm({ ...form, duration: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Timing *</label>
                <input
                  required
                  value={form.timing}
                  onChange={(e) => setForm({ ...form, timing: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Venue *</label>
                <input
                  required
                  value={form.venue}
                  onChange={(e) => setForm({ ...form, venue: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Icon</label>
                <select
                  value={form.icon_key}
                  onChange={(e) => setForm({ ...form, icon_key: e.target.value })}
                  className={inputCls}
                >
                  {EVENT_ICON_OPTIONS.map((key) => (
                    <option key={key} value={key} className="bg-[#050806]">
                      {key}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Accent Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={form.accent_color}
                    onChange={(e) => setForm({ ...form, accent_color: e.target.value })}
                    className="h-10 w-12 cursor-pointer rounded-lg border border-white/15 bg-black/50"
                  />
                  <input
                    value={form.accent_color}
                    onChange={(e) => setForm({ ...form, accent_color: e.target.value })}
                    className={inputCls}
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Description *</label>
                <textarea
                  required
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Rules (One rule per line)</label>
                <textarea
                  rows={5}
                  value={form.rulesText}
                  onChange={(e) => setForm({ ...form, rulesText: e.target.value })}
                  className={inputCls}
                  placeholder="Two participants per team.&#10;No mobile phones allowed."
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Topics (Optional — one per line)</label>
                <textarea
                  rows={3}
                  value={form.topicsText}
                  onChange={(e) => setForm({ ...form, topicsText: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Submission Deadline (Optional)</label>
                <input
                  value={form.submission_deadline}
                  onChange={(e) =>
                    setForm({ ...form, submission_deadline: e.target.value })
                  }
                  className={inputCls}
                  placeholder="e.g. 18.01.2027"
                />
              </div>
              <div>
                <label className={labelCls}>Submission Email (Optional)</label>
                <input
                  value={form.submission_email}
                  onChange={(e) => setForm({ ...form, submission_email: e.target.value })}
                  className={inputCls}
                  placeholder="techsys2027@gmail.com"
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Registration Info</label>
                <input
                  value={form.registration_info}
                  onChange={(e) => setForm({ ...form, registration_info: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Event Banner Image</label>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    value={form.banner_url}
                    onChange={(e) => setForm({ ...form, banner_url: e.target.value })}
                    placeholder="Upload an image or paste URL"
                    className={`${inputCls} flex-1`}
                  />
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-xs font-medium text-white hover:bg-white/12">
                    <Upload className="h-3.5 w-3.5 text-[#10E86B]" />
                    {uploading ? 'Uploading...' : 'Upload'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleUploadBanner}
                      className="hidden"
                    />
                  </label>
                </div>
                {form.banner_url && (
                  <img
                    src={form.banner_url}
                    alt="Preview"
                    className="mt-3 h-28 w-full rounded-xl border border-white/10 object-cover"
                  />
                )}
              </div>

              <div className="flex items-center gap-3 sm:col-span-2">
                <input
                  id="ev-published"
                  type="checkbox"
                  checked={form.is_published}
                  onChange={(e) => setForm({ ...form, is_published: e.target.checked })}
                  className="h-4 w-4 accent-[#10E86B]"
                />
                <label htmlFor="ev-published" className="text-sm text-white/90">
                  Publish this event on the public website
                </label>
              </div>
            </div>

            <div className="mt-7 flex items-center justify-end gap-3 border-t border-white/10 pt-5">
              <button
                type="button"
                onClick={closeModal}
                className="rounded-xl border border-white/12 px-4 py-2.5 text-xs font-medium text-white/75 hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl px-5 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-white transition hover:brightness-110 disabled:opacity-60"
                style={{ background: 'linear-gradient(120deg, #10E86B, #0B8A42)' }}
              >
                {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Event'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.title}"?`}
        description="This permanently removes the event from the database. Schedule links pointing to it will be unlinked."
        confirmLabel="Delete Event"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
