import { Plus, Trash2 } from 'lucide-react';
import type { SiteConfig } from '../../types';
import { isoToIstLocalInput, istLocalInputToIso } from '../../lib/countdown';

interface ContentTabProps {
  draft: SiteConfig;
  onChange: (next: SiteConfig) => void;
}

export function ContentTab({ draft, onChange }: ContentTabProps) {
  const inputCls =
    'w-full rounded-xl border border-white/12 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-white/30 outline-none transition focus:border-[#10E86B]/70';
  const labelCls =
    'font-mono-tech mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9aa3b8]';
  const cardCls = 'glass-panel rounded-2xl border border-white/10 p-6 space-y-5';

  const setBrand = (patch: Partial<SiteConfig['brand']>) =>
    onChange({ ...draft, brand: { ...draft.brand, ...patch } });
  const setAbout = (patch: Partial<SiteConfig['about']>) =>
    onChange({ ...draft, about: { ...draft.about, ...patch } });
  const setCountdown = (patch: Partial<SiteConfig['countdown']>) =>
    onChange({ ...draft, countdown: { ...draft.countdown, ...patch } });
  const setReg = (patch: Partial<SiteConfig['registration']>) =>
    onChange({ ...draft, registration: { ...draft.registration, ...patch } });
  const setContact = (patch: Partial<SiteConfig['contact']>) =>
    onChange({ ...draft, contact: { ...draft.contact, ...patch } });
  const setFooter = (patch: Partial<SiteConfig['footer']>) =>
    onChange({ ...draft, footer: { ...draft.footer, ...patch } });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-syne text-xl font-bold text-white">
          Content & Countdown Editor
        </h2>
        <p className="text-xs text-[#9aa3b8]">
          Use "Save Draft" to preview privately, or "Publish Live" to push changes to the public website.
        </p>
      </div>

      {/* Brand & Hero */}
      <div className={cardCls}>
        <h3 className="font-display text-sm font-bold tracking-wider text-[#10E86B]">
          BRANDING & HERO
        </h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelCls}>Homepage Title</label>
            <input
              value={draft.brand.title}
              onChange={(e) => setBrand({ title: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Tagline (Optional)</label>
            <input
              value={draft.brand.tagline}
              onChange={(e) => setBrand({ tagline: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>College Name</label>
            <input
              value={draft.brand.college}
              onChange={(e) => setBrand({ college: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Department</label>
            <input
              value={draft.brand.department}
              onChange={(e) => setBrand({ department: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Event Type Badge</label>
            <input
              value={draft.brand.heroBadge}
              onChange={(e) => setBrand({ heroBadge: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Display Date Label</label>
            <input
              value={draft.brand.eventDateLabel}
              onChange={(e) => setBrand({ eventDateLabel: e.target.value })}
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Intro Subtitle</label>
            <input
              value={draft.brand.introSubtitle}
              onChange={(e) => setBrand({ introSubtitle: e.target.value })}
              className={inputCls}
            />
          </div>
          <div className="flex items-center gap-3 sm:col-span-2">
            <input
              id="intro-enabled"
              type="checkbox"
              checked={draft.brand.introEnabled}
              onChange={(e) => setBrand({ introEnabled: e.target.checked })}
              className="h-4 w-4 accent-[#10E86B]"
            />
            <label htmlFor="intro-enabled" className="text-sm text-white/90">
              Enable cinematic intro animation for first-time visitors
            </label>
          </div>
        </div>
      </div>

      {/* Countdown Target */}
      <div className={cardCls}>
        <h3 className="font-display text-sm font-bold tracking-wider text-[#C9A44C]">
          DOOMSDAY COUNTDOWN (ASIA/KOLKATA • IST)
        </h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelCls}>Event Start (IST)</label>
            <input
              type="datetime-local"
              value={isoToIstLocalInput(draft.countdown.targetIso)}
              onChange={(e) =>
                setCountdown({ targetIso: istLocalInputToIso(e.target.value) })
              }
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Event End (IST)</label>
            <input
              type="datetime-local"
              value={isoToIstLocalInput(draft.countdown.endIso)}
              onChange={(e) =>
                setCountdown({ endIso: istLocalInputToIso(e.target.value) })
              }
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Countdown Label</label>
            <input
              value={draft.countdown.label}
              onChange={(e) => setCountdown({ label: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Text When Event Is Live</label>
            <input
              value={draft.countdown.liveText}
              onChange={(e) => setCountdown({ liveText: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Text When Event Completed</label>
            <input
              value={draft.countdown.completedText}
              onChange={(e) => setCountdown({ completedText: e.target.value })}
              className={inputCls}
            />
          </div>
        </div>
      </div>

      {/* About */}
      <div className={cardCls}>
        <h3 className="font-display text-sm font-bold tracking-wider text-[#0B8A42]">
          ABOUT SECTION
        </h3>
        <div className="space-y-4">
          <div>
            <label className={labelCls}>Section Heading</label>
            <input
              value={draft.about.heading}
              onChange={(e) => setAbout({ heading: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Primary Statement</label>
            <textarea
              rows={3}
              value={draft.about.statement}
              onChange={(e) => setAbout({ statement: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Secondary Description</label>
            <textarea
              rows={3}
              value={draft.about.secondaryText}
              onChange={(e) => setAbout({ secondaryText: e.target.value })}
              className={inputCls}
            />
          </div>
        </div>
      </div>

      {/* Registration */}
      <div className={cardCls}>
        <h3 className="font-display text-sm font-bold tracking-wider text-[#10E86B]">
          REGISTRATION & INSTRUCTIONS
        </h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelCls}>Registration Fee</label>
            <input
              value={draft.registration.fee}
              onChange={(e) => setReg({ fee: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Registration Deadline</label>
            <input
              value={draft.registration.deadline}
              onChange={(e) => setReg({ deadline: e.target.value })}
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>UPI ID (Also editable under Registrations & QR)</label>
            <input
              value={draft.registration.upiId || ''}
              onChange={(e) => setReg({ upiId: e.target.value })}
              placeholder="e.g. techsys2027@upi"
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Includes (comma separated)</label>
            <input
              value={draft.registration.includes.join(', ')}
              onChange={(e) =>
                setReg({
                  includes: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Registration Steps (one per line)</label>
            <textarea
              rows={3}
              value={draft.registration.instructions.join('\n')}
              onChange={(e) =>
                setReg({
                  instructions: e.target.value
                    .split('\n')
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>General Instructions (one per line)</label>
            <textarea
              rows={5}
              value={draft.registration.generalInstructions.join('\n')}
              onChange={(e) =>
                setReg({
                  generalInstructions: e.target.value
                    .split('\n')
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              className={inputCls}
            />
          </div>
        </div>
      </div>

      {/* Contact */}
      <div className={cardCls}>
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold tracking-wider text-[#C9A44C]">
            CONTACT DETAILS
          </h3>
          <button
            type="button"
            onClick={() =>
              setContact({
                coordinators: [
                  ...draft.contact.coordinators,
                  { name: 'New Coordinator', phone: '', role: 'Coordinator' },
                ],
              })
            }
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1.5 text-xs text-white hover:bg-white/10"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Contact
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelCls}>Official Email</label>
            <input
              type="email"
              value={draft.contact.email}
              onChange={(e) => setContact({ email: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Address / Dept Line</label>
            <input
              value={draft.contact.address}
              onChange={(e) => setContact({ address: e.target.value })}
              className={inputCls}
            />
          </div>
        </div>

        <div className="space-y-3">
          {draft.contact.coordinators.map((c, idx) => (
            <div
              key={idx}
              className="grid items-end gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-3 sm:grid-cols-12"
            >
              <div className="sm:col-span-4">
                <label className={labelCls}>Name</label>
                <input
                  value={c.name}
                  onChange={(e) => {
                    const next = [...draft.contact.coordinators];
                    next[idx] = { ...next[idx], name: e.target.value };
                    setContact({ coordinators: next });
                  }}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-4">
                <label className={labelCls}>Phone</label>
                <input
                  value={c.phone}
                  onChange={(e) => {
                    const next = [...draft.contact.coordinators];
                    next[idx] = { ...next[idx], phone: e.target.value };
                    setContact({ coordinators: next });
                  }}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-3">
                <label className={labelCls}>Role</label>
                <input
                  value={c.role || ''}
                  onChange={(e) => {
                    const next = [...draft.contact.coordinators];
                    next[idx] = { ...next[idx], role: e.target.value };
                    setContact({ coordinators: next });
                  }}
                  className={inputCls}
                />
              </div>
              <div className="flex justify-end sm:col-span-1">
                <button
                  type="button"
                  onClick={() =>
                    setContact({
                      coordinators: draft.contact.coordinators.filter(
                        (_, i) => i !== idx
                      ),
                    })
                  }
                  className="rounded-lg border border-[#C9A44C]/30 bg-[#C9A44C]/10 p-2.5 text-[#C9A44C]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className={cardCls}>
        <h3 className="font-display text-sm font-bold tracking-wider text-[#0B8A42]">
          FOOTER
        </h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className={labelCls}>Footer Note</label>
            <input
              value={draft.footer.note}
              onChange={(e) => setFooter({ note: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Copyright Line</label>
            <input
              value={draft.footer.copyright}
              onChange={(e) => setFooter({ copyright: e.target.value })}
              className={inputCls}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
