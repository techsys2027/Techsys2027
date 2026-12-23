import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Mail,
  QrCode,
  Search,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import type { RegistrationItem, RegistrationStatus, SiteConfig } from '../../types';
import { apiRequest } from '../../lib/api';
import { compressImageToBase64, formatBase64SizeKb } from '../../lib/imageToBase64';
import { useToast } from '../Toast';
import { ConfirmModal } from '../ConfirmModal';

interface RegistrationsTabProps {
  registrations: RegistrationItem[];
  config: SiteConfig;
  onRefresh: () => Promise<void>;
  onQrUpdated: (nextConfig: SiteConfig) => void;
}

export function RegistrationsTab({
  registrations,
  config,
  onRefresh,
  onQrUpdated,
}: RegistrationsTabProps) {
  const { push } = useToast();

  const [qrBase64, setQrBase64] = useState(config.registration.paymentQrBase64 || '');
  const [upiId, setUpiId] = useState(config.registration.upiId || '');
  const [paymentNote, setPaymentNote] = useState(
    config.registration.paymentNote ||
      'Scan the QR code to pay and upload your payment screenshot.'
  );
  const [savingQr, setSavingQr] = useState(false);

  const initialEmails = config.registration.notificationEmails || [];
  const [notifyEmail1, setNotifyEmail1] = useState(initialEmails[0] || '');
  const [notifyEmail2, setNotifyEmail2] = useState(initialEmails[1] || '');
  const [notifyEmail3, setNotifyEmail3] = useState(initialEmails[2] || '');
  const [savingEmails, setSavingEmails] = useState(false);

  const [queryText, setQueryText] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | RegistrationStatus>('all');
  const [proofPreview, setProofPreview] = useState<RegistrationItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RegistrationItem | null>(null);
  const [statusModal, setStatusModal] = useState<{
    item: RegistrationItem;
    status: 'verified' | 'rejected';
  } | null>(null);
  const [statusNote, setStatusNote] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);

  const handleQrFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const b64 = await compressImageToBase64(file, {
        maxDimension: 620,
        quality: 0.85,
        preservePng: true,
      });
      setQrBase64(b64);
      push(`QR image loaded (${formatBase64SizeKb(b64)}) — click Save QR to publish`, 'info');
    } catch (err: any) {
      push(err?.message || 'Failed to read QR image', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveQr = async () => {
    setSavingQr(true);
    try {
      const res = await apiRequest<{ publishedConfig: SiteConfig }>('/api/admin/payment-qr', {
        method: 'PUT',
        body: JSON.stringify({
          paymentQrBase64: qrBase64,
          upiId: upiId.trim(),
          paymentNote: paymentNote.trim(),
        }),
      });
      onQrUpdated(res.publishedConfig);
      push('Payment QR scanner published live!', 'success');
    } catch (err: any) {
      push(err?.message || 'Failed to save QR scanner', 'error');
    } finally {
      setSavingQr(false);
    }
  };

  const handleSaveNotificationEmails = async () => {
    setSavingEmails(true);
    try {
      const res = await apiRequest<{ publishedConfig: SiteConfig }>(
        '/api/admin/notification-emails',
        {
          method: 'PUT',
          body: JSON.stringify({
            notificationEmails: [
              notifyEmail1.trim(),
              notifyEmail2.trim(),
              notifyEmail3.trim(),
            ],
          }),
        }
      );
      onQrUpdated(res.publishedConfig);
      const saved = res.publishedConfig.registration.notificationEmails || [];
      setNotifyEmail1(saved[0] || '');
      setNotifyEmail2(saved[1] || '');
      setNotifyEmail3(saved[2] || '');
      push('Notification email IDs saved!', 'success');
    } catch (err: any) {
      push(err?.message || 'Failed to save notification emails', 'error');
    } finally {
      setSavingEmails(false);
    }
  };

  const openStatusModal = (item: RegistrationItem, status: 'verified' | 'rejected') => {
    setStatusNote(item.admin_note || '');
    setStatusModal({ item, status });
  };

  const handleStatus = async (
    item: RegistrationItem,
    status: RegistrationStatus,
    adminNote = ''
  ) => {
    setBusyId(item.id);
    try {
      const res = await apiRequest<{
        registration: RegistrationItem;
        emailResult?: {
          sent: boolean;
          reason?: string;
          to?: string;
          error?: string;
        } | null;
      }>(`/api/admin/registrations/${item.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, admin_note: adminNote }),
      });
      if (status === 'verified' || status === 'rejected') {
        if (res.emailResult?.sent) {
          push(
            `${item.pass_code} marked as ${status} • Confirmation mail sent to ${res.emailResult.to || item.email}`,
            'success'
          );
        } else if (res.emailResult?.reason === 'smtp_not_configured') {
          push(
            `${item.pass_code} marked as ${status} • Mail skipped (configure mail provider on server)`,
            'info'
          );
        } else {
          push(
            `${item.pass_code} marked as ${status} • Mail failed${
              res.emailResult?.error ? `: ${res.emailResult.error}` : ''
            }`,
            'error'
          );
        }
      } else {
        push(`${item.pass_code} marked as ${status}`, 'success');
      }
      await onRefresh();
      if (proofPreview?.id === item.id) {
        setProofPreview({ ...proofPreview, status, admin_note: adminNote });
      }
      setStatusModal(null);
      setStatusNote('');
    } catch (err: any) {
      push(err?.message || 'Status update failed', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await apiRequest(`/api/admin/registrations/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      push(`Deleted ${deleteTarget.pass_code}`, 'success');
      setDeleteTarget(null);
      await onRefresh();
    } catch (err: any) {
      push(err?.message || 'Delete failed', 'error');
    }
  };

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return registrations.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (r.staff_name || '').toLowerCase().includes(q) ||
        r.full_name.toLowerCase().includes(q) ||
        r.college.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q) ||
        r.pass_code.toLowerCase().includes(q) ||
        r.transaction_id.toLowerCase().includes(q) ||
        (r.staff_phone || r.phone || '').includes(q) ||
        r.email.toLowerCase().includes(q)
      );
    });
  }, [registrations, queryText, statusFilter]);

  const exportCsv = () => {
    const headers = [
      'Pass Code',
      'College',
      'Department',
      'Staff Name',
      'Staff Mobile',
      'Staff Food',
      'Email',
      'Total Students',
      'Total Veg',
      'Total Non-Veg',
      'Total Amount',
      'Transaction ID',
      'Status',
      'Event Teams',
      'Submitted At',
    ];
    const rows = filtered.map((r) => [
      r.pass_code,
      r.college,
      r.department,
      r.staff_name || r.full_name,
      r.staff_phone || r.phone,
      r.food_summary?.staff_food || r.staff_food || 'N/A',
      r.email,
      r.total_participants ?? r.participants?.length ?? 1,
      r.food_summary?.total_veg ?? '',
      r.food_summary?.total_non_veg ?? '',
      r.total_amount ?? r.amount_label,
      r.transaction_id,
      r.status,
      r.team_members || r.events_selected.join(' | '),
      r.created_at,
    ]);
    const csv = [headers, ...rows]
      .map((row) =>
        row.map((val) => `"${String(val ?? '').replace(/"/g, '""')}"`).join(',')
      )
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `techsys27-registrations.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Aggregate catering & revenue counters across all submissions
  const totals = useMemo(() => {
    let students = 0;
    let veg = 0;
    let nonVeg = 0;
    let amount = 0;
    for (const r of registrations) {
      if (r.status === 'rejected') continue;
      students += r.total_participants ?? r.participants?.length ?? 1;
      veg += r.food_summary?.total_veg ?? 0;
      nonVeg += r.food_summary?.total_non_veg ?? 0;
      amount += r.total_amount ?? 0;
    }
    return {
      colleges: registrations.length,
      pending: registrations.filter((r) => r.status === 'pending').length,
      students,
      veg,
      nonVeg,
      amount,
    };
  }, [registrations]);

  const inputCls =
    'w-full rounded-xl border border-white/12 bg-black/60 px-3.5 py-2.5 text-sm text-white placeholder-white/30 outline-none focus:border-[#10E86B]/70';
  const labelCls =
    'font-mono-tech mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#98a69e]';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-syne text-xl font-bold text-white">
            Registrations, Food &amp; Payment QR
          </h2>
          <p className="text-xs text-[#9aa3b8]">
            Manage the payment QR scanner and review college submissions, event teams, Veg/Non-Veg totals, and base64 screenshots.
          </p>
        </div>
        {registrations.length > 0 && (
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-semibold text-white hover:bg-white/10"
          >
            <Download className="h-3.5 w-3.5 text-[#10E86B]" />
            Export CSV
          </button>
        )}
      </div>

      {/* ── PAYMENT QR SCANNER MANAGER (BASE64) ── */}
      <div className="glass-panel grid gap-5 rounded-2xl border border-[#10E86B]/30 p-5 sm:grid-cols-12 sm:p-6">
        <div className="flex flex-col items-center justify-center sm:col-span-4">
          {qrBase64 ? (
            <div className="overflow-hidden rounded-2xl border border-white/15 bg-white p-2.5">
              <img
                src={qrBase64}
                alt="Admin Payment QR"
                className="h-40 w-40 object-contain"
              />
            </div>
          ) : (
            <div className="flex h-40 w-40 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/20 bg-white/[0.02] text-xs text-[#98a69e]">
              <QrCode className="h-8 w-8 text-[#10E86B]/60" />
              No QR uploaded
            </div>
          )}
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#10E86B]/40 bg-[#10E86B]/12 px-3.5 py-2 text-xs font-semibold text-[#10E86B] hover:bg-[#10E86B]/22">
              <Upload className="h-3.5 w-3.5" />
              {qrBase64 ? 'Replace QR' : 'Upload QR'}
              <input
                type="file"
                accept="image/*"
                onChange={handleQrFile}
                className="hidden"
              />
            </label>
            {qrBase64 && (
              <button
                type="button"
                onClick={() => setQrBase64('')}
                className="rounded-xl border border-white/12 px-3 py-2 text-xs text-[#C9A44C] hover:bg-white/[0.05]"
              >
                Clear
              </button>
            )}
          </div>
          {qrBase64 && (
            <span className="mt-1.5 font-mono-tech text-[10px] text-[#98a69e]">
              Base64 size: {formatBase64SizeKb(qrBase64)}
            </span>
          )}
        </div>

        <div className="flex flex-col justify-between space-y-4 sm:col-span-8">
          <div className="space-y-4">
            <h3 className="font-display text-sm font-bold tracking-wider text-[#10E86B]">
              OFFICIAL PAYMENT QR SCANNER (BASE64)
            </h3>
            <div>
              <label className={labelCls}>UPI ID (Optional — shown with Copy button)</label>
              <input
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="e.g. techsys2027@upi"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Payment Instructions Note</label>
              <input
                value={paymentNote}
                onChange={(e) => setPaymentNote(e.target.value)}
                placeholder="Scan the QR code to pay and upload your payment screenshot."
                className={inputCls}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleSaveQr}
              disabled={savingQr}
              className="rounded-xl px-5 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-black transition hover:brightness-110 disabled:opacity-60"
              style={{ background: 'linear-gradient(120deg, #10E86B, #C9A44C)' }}
            >
              {savingQr ? 'Saving QR...' : 'Save & Publish QR'}
            </button>
          </div>
        </div>
      </div>

      {/* ── AUTO EMAIL NOTIFICATION SETTINGS (UP TO 3 MAIL IDS) ── */}
      <div className="glass-panel space-y-4 rounded-2xl border border-[#C9A44C]/30 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#C9A44C]/40 bg-[#C9A44C]/12 text-[#C9A44C]">
              <Mail className="h-4 w-4" />
            </span>
            <div>
              <h3 className="font-display text-sm font-bold tracking-wider text-[#C9A44C]">
                NOTIFICATION EMAIL IDS (AUTO MAIL)
              </h3>
              <p className="text-[11px] text-[#9aa3b8]">
                New registrations send alerts to all saved mails. Accept/Reject confirmation mails (with Pass ID &amp; participant list) are sent using Email 1.
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className={labelCls}>Email 1 (Primary Sender / Reply-To)</label>
            <input
              type="email"
              value={notifyEmail1}
              onChange={(e) => setNotifyEmail1(e.target.value)}
              placeholder="primary@example.com"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Email 2 (Notification)</label>
            <input
              type="email"
              value={notifyEmail2}
              onChange={(e) => setNotifyEmail2(e.target.value)}
              placeholder="admin2@example.com"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Email 3 (Notification)</label>
            <input
              type="email"
              value={notifyEmail3}
              onChange={(e) => setNotifyEmail3(e.target.value)}
              placeholder="admin3@example.com"
              className={inputCls}
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleSaveNotificationEmails}
            disabled={savingEmails}
            className="rounded-xl px-5 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-black transition hover:brightness-110 disabled:opacity-60"
            style={{ background: 'linear-gradient(120deg, #C9A44C, #10E86B)' }}
          >
            {savingEmails ? 'Saving Emails...' : 'Save Notification Emails'}
          </button>
        </div>
      </div>

      {/* ── OVERALL COUNTS & FOOD PREP SUMMARY ── */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {[
          { label: 'Submissions', value: totals.colleges, color: '#dce5e0' },
          { label: 'Pending Review', value: totals.pending, color: '#C9A44C' },
          { label: 'Total Students', value: totals.students, color: '#10E86B' },
          { label: 'Meals Veg / NV', value: `${totals.veg} / ${totals.nonVeg}`, color: '#4ade80' },
          { label: 'Total Fees', value: `₹${totals.amount}`, color: '#C9A44C' },
        ].map((s) => (
          <div
            key={s.label}
            className="glass-panel rounded-2xl border border-white/10 p-4"
          >
            <div className="font-mono-tech text-[9px] uppercase tracking-[0.18em] text-[#98a69e]">
              {s.label}
            </div>
            <div
              className="font-display mt-1.5 text-xl font-black sm:text-2xl"
              style={{ color: s.color }}
            >
              {s.value}
            </div>
          </div>
        ))}
      </div>

      {/* ── SEARCH & FILTER ── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/35" />
          <input
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search college, staff, pass ID, UTR..."
            className={`${inputCls} pl-10`}
          />
        </div>
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] p-1">
          {(['all', 'pending', 'verified', 'rejected'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-3 py-1.5 font-mono-tech text-[10px] font-semibold uppercase tracking-[0.14em] transition ${
                statusFilter === st
                  ? 'bg-[#10E86B]/20 text-[#10E86B]'
                  : 'text-[#98a69e] hover:text-white'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* ── REGISTRATIONS LIST ── */}
      {filtered.length === 0 ? (
        <div className="glass-panel rounded-2xl border border-white/10 p-10 text-center text-sm text-[#98a69e]">
          {registrations.length === 0
            ? 'No registrations submitted yet.'
            : 'No registrations match your filter.'}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((reg) => {
            const badgeColor =
              reg.status === 'verified'
                ? '#10E86B'
                : reg.status === 'rejected'
                ? '#e57373'
                : '#C9A44C';
            const studentCount = reg.total_participants ?? reg.participants?.length ?? 1;
            return (
              <div
                key={reg.id}
                className="glass-panel space-y-3 rounded-2xl border border-white/10 p-4 sm:p-5"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 items-start gap-4">
                    <button
                      type="button"
                      onClick={() => setProofPreview(reg)}
                      title="View full payment screenshot"
                      className="group relative h-20 w-16 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-black"
                    >
                      <img
                        src={reg.payment_proof_base64}
                        alt={`Payment proof for ${reg.college}`}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute inset-0 flex items-center justify-center bg-black/55 opacity-0 transition group-hover:opacity-100">
                        <Eye className="h-4 w-4 text-[#10E86B]" />
                      </span>
                    </button>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-tech text-xs font-bold text-[#10E86B]">
                          {reg.pass_code}
                        </span>
                        <span className="font-syne text-sm font-bold text-white sm:text-base">
                          {reg.college}
                        </span>
                        <span
                          className="rounded-full px-2 py-0.5 font-mono-tech text-[9px] font-semibold uppercase tracking-[0.14em]"
                          style={{ backgroundColor: `${badgeColor}22`, color: badgeColor }}
                        >
                          {reg.status}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#b8c4be]">
                        Dept: {reg.department} •{' '}
                        {reg.staff_attending === false || !reg.staff_name ? (
                          <span className="text-[#98a69e]">No Staff Accompanying</span>
                        ) : (
                          <>
                            Staff: <strong className="text-white">{reg.staff_name}</strong> ({reg.staff_phone || reg.phone})
                          </>
                        )}
                      </p>
                      <p className="font-mono-tech mt-0.5 text-[11px] text-[#98a69e]">
                        {reg.email} • UTR: {reg.transaction_id} • <span className="text-[#C9A44C] font-semibold">{reg.amount_label}</span> ({studentCount} student{studentCount > 1 ? 's' : ''})
                      </p>

                      {reg.food_summary && (
                        <div className="mt-2 flex flex-wrap gap-1.5 font-mono-tech text-[10px]">
                          <span className="rounded-md bg-[#10E86B]/15 px-2 py-0.5 text-[#10E86B]">
                            Veg: {reg.food_summary.total_veg}
                          </span>
                          <span className="rounded-md bg-[#C9A44C]/15 px-2 py-0.5 text-[#C9A44C]">
                            Non-Veg: {reg.food_summary.total_non_veg}
                          </span>
                          <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[#b8c4be]">
                            Staff Food: {reg.food_summary.staff_food === 'none' ? 'None' : `${reg.food_summary.staff_food} (FREE)`}
                          </span>
                        </div>
                      )}

                      {reg.admin_note && (
                        <p className="mt-2 rounded-lg border border-[#C9A44C]/25 bg-[#C9A44C]/8 px-2.5 py-1.5 text-[11px] text-[#f1e3b8]">
                          <strong className="text-[#C9A44C]">Admin Note:</strong> {reg.admin_note}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                    {reg.status === 'pending' ? (
                      <>
                        <button
                          type="button"
                          disabled={busyId === reg.id}
                          onClick={() => openStatusModal(reg, 'verified')}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#10E86B]/35 bg-[#10E86B]/12 px-2.5 py-2 text-[11px] font-semibold text-[#10E86B] hover:bg-[#10E86B]/22"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Verify
                        </button>
                        <button
                          type="button"
                          disabled={busyId === reg.id}
                          onClick={() => handleStatus(reg, 'pending')}
                          className="rounded-lg border border-white/12 bg-white/[0.04] p-2 text-[#C9A44C] hover:bg-white/10"
                        >
                          <Clock className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === reg.id}
                          onClick={() => openStatusModal(reg, 'rejected')}
                          className="rounded-lg border border-white/12 bg-white/[0.04] p-2 text-[#e57373] hover:bg-white/10"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                        </button>
                      </>
                    ) : (
                      <span
                        className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg border px-3 py-2 font-mono-tech text-[10px] font-semibold uppercase tracking-[0.14em] opacity-85"
                        style={
                          reg.status === 'verified'
                            ? {
                                borderColor: 'rgba(16, 232, 107, 0.35)',
                                backgroundColor: 'rgba(16, 232, 107, 0.1)',
                                color: '#10E86B',
                              }
                            : {
                                borderColor: 'rgba(229, 115, 115, 0.35)',
                                backgroundColor: 'rgba(229, 115, 115, 0.1)',
                                color: '#e57373',
                              }
                        }
                      >
                        {reg.status === 'verified' ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5" />
                        )}
                        {reg.status === 'verified' ? 'Verified' : 'Rejected'}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(reg)}
                      className="rounded-lg border border-[#C9A44C]/30 bg-[#C9A44C]/10 p-2 text-[#C9A44C] hover:bg-[#C9A44C]/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Per-Event Assigned Teams Breakdown */}
                {reg.event_teams && reg.event_teams.length > 0 ? (
                  <div className="grid gap-1.5 border-t border-white/[0.08] pt-3 sm:grid-cols-2">
                    {reg.event_teams.map((t) => (
                      <div
                        key={t.event_title}
                        className="rounded-xl border border-white/[0.07] bg-black/40 px-3 py-2 text-xs"
                      >
                        <span className="font-semibold text-[#10E86B]">{t.event_title}:</span>{' '}
                        <span className="text-[#dce5e0]">
                          {t.members
                            .map((m) => `${m.name}${m.class_name ? ` (${m.class_name})` : ''}`)
                            .join(', ')}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5 border-t border-white/[0.08] pt-3">
                    {reg.events_selected.map((ev) => (
                      <span
                        key={ev}
                        className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-[#dce5e0]"
                      >
                        {ev}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Fullscreen Payment Proof Lightbox */}
      {proofPreview && (
        <div
          className="fixed inset-0 z-[260] flex items-center justify-center bg-black/90 p-4 backdrop-blur-md"
          onClick={() => setProofPreview(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-panel-strong relative max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/15 p-5 sm:p-6"
          >
            <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <div className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#10E86B]">
                  {proofPreview.pass_code} • UTR {proofPreview.transaction_id} • {proofPreview.amount_label}
                </div>
                <h3 className="font-syne text-lg font-bold text-white">
                  {proofPreview.college}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setProofPreview(null)}
                className="rounded-lg border border-white/12 p-1.5 text-white/75 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={proofPreview.payment_proof_base64}
              alt="Payment proof"
              className="mx-auto max-h-[55vh] rounded-2xl border border-white/10 object-contain"
            />
            {proofPreview.participants && proofPreview.participants.length > 0 && (
              <div className="mt-4 rounded-xl border border-white/10 bg-black/40 p-3 text-xs">
                <div className="font-mono-tech mb-1.5 text-[10px] uppercase text-[#98a69e]">
                  Participants ({proofPreview.participants.length})
                </div>
                <div className="space-y-1">
                  {proofPreview.participants.map((p, i) => (
                    <div key={p.id} className="flex justify-between text-[#dce5e0]">
                      <span>
                        {i + 1}. {p.name} ({p.class_name})
                      </span>
                      <span className="font-mono-tech uppercase text-[#10E86B]">
                        {p.food === 'veg' ? 'Veg' : 'Non-Veg'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              {proofPreview.status === 'pending' ? (
                <>
                  <button
                    type="button"
                    onClick={() => openStatusModal(proofPreview, 'rejected')}
                    className="rounded-xl border border-[#e57373]/40 bg-[#e57373]/12 px-4 py-2 text-xs font-semibold text-[#e57373]"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => openStatusModal(proofPreview, 'verified')}
                    className="rounded-xl px-5 py-2 text-xs font-bold text-black"
                    style={{ background: 'linear-gradient(120deg, #10E86B, #C9A44C)' }}
                  >
                    Verify Payment
                  </button>
                </>
              ) : (
                <span
                  className="inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 font-mono-tech text-[11px] font-semibold uppercase tracking-[0.14em]"
                  style={
                    proofPreview.status === 'verified'
                      ? {
                          borderColor: 'rgba(16, 232, 107, 0.35)',
                          backgroundColor: 'rgba(16, 232, 107, 0.1)',
                          color: '#10E86B',
                        }
                      : {
                          borderColor: 'rgba(229, 115, 115, 0.35)',
                          backgroundColor: 'rgba(229, 115, 115, 0.1)',
                          color: '#e57373',
                        }
                  }
                >
                  {proofPreview.status === 'verified' ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5" />
                  )}
                  Already {proofPreview.status === 'verified' ? 'Verified' : 'Rejected'}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Verify / Reject with Optional Admin Suggestion / Comment Modal */}
      {statusModal && (
        <div
          className="fixed inset-0 z-[270] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
          onClick={() => {
            if (busyId === null) setStatusModal(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-panel-strong w-full max-w-md rounded-3xl border border-white/15 p-5 sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div
                  className="font-mono-tech text-[10px] font-semibold uppercase tracking-[0.2em]"
                  style={{
                    color: statusModal.status === 'verified' ? '#10E86B' : '#e57373',
                  }}
                >
                  {statusModal.status === 'verified'
                    ? 'Verify & Send Confirmation Mail'
                    : 'Reject & Send Update Mail'}
                </div>
                <h3 className="font-syne mt-1 text-lg font-bold text-white">
                  {statusModal.item.pass_code} — {statusModal.item.college}
                </h3>
                <p className="mt-0.5 text-xs text-[#9aa3b8]">
                  Email will be sent to <span className="text-white">{statusModal.item.email}</span>
                </p>
              </div>
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => setStatusModal(null)}
                className="rounded-lg border border-white/12 p-1.5 text-white/75 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4">
              <label className={labelCls}>
                Admin Suggestion / Comment (Optional — included in mail)
              </label>
              <textarea
                rows={4}
                maxLength={300}
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder={
                  statusModal.status === 'verified'
                    ? 'e.g. Please bring your College ID card and Bonafide Certificate before 9:30 AM.'
                    : 'e.g. Payment screenshot is unclear / UTR mismatch. Please reply with payment proof.'
                }
                className={`${inputCls} resize-none`}
              />
              <div className="mt-1 flex justify-between text-[10px] text-[#98a69e]">
                <span>This note will appear directly inside the participant&apos;s email.</span>
                <span className="font-mono-tech">{statusNote.length}/300</span>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => setStatusModal(null)}
                className="rounded-xl border border-white/12 px-4 py-2 text-xs font-semibold text-[#b8c4be] hover:bg-white/[0.05]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() =>
                  handleStatus(
                    statusModal.item,
                    statusModal.status,
                    statusNote.trim()
                  )
                }
                className="rounded-xl px-5 py-2 text-xs font-bold uppercase tracking-[0.12em] disabled:opacity-60"
                style={
                  statusModal.status === 'verified'
                    ? {
                        background: 'linear-gradient(120deg, #10E86B, #C9A44C)',
                        color: '#000',
                      }
                    : {
                        backgroundColor: 'rgba(229, 115, 115, 0.2)',
                        border: '1px solid rgba(229, 115, 115, 0.5)',
                        color: '#f2a2a2',
                      }
                }
              >
                {busyId !== null
                  ? 'Sending...'
                  : statusModal.status === 'verified'
                  ? 'Confirm Verify & Send Mail'
                  : 'Confirm Reject & Send Mail'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={`Delete registration ${deleteTarget?.pass_code}?`}
        description="This permanently removes the college registration, team assignments, food counts, and payment proof screenshot from Firebase Firestore."
        confirmLabel="Delete Registration"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
