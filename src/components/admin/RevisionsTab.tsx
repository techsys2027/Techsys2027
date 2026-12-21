import { useState } from 'react';
import { History, RotateCcw } from 'lucide-react';
import type { RevisionItem } from '../../types';
import { ConfirmModal } from '../ConfirmModal';

interface RevisionsTabProps {
  revisions: RevisionItem[];
  onRestore: (id: number) => Promise<void>;
}

export function RevisionsTab({ revisions, onRestore }: RevisionsTabProps) {
  const [target, setTarget] = useState<RevisionItem | null>(null);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-syne text-xl font-bold text-white">
          Revision History & Restore
        </h2>
        <p className="text-xs text-[#9aa3b8]">
          Every time you publish changes, a snapshot is archived here so you can safely revert anytime.
        </p>
      </div>

      <div className="space-y-3">
        {revisions.length === 0 ? (
          <div className="glass-panel rounded-2xl p-8 text-center text-sm text-[#9aa3b8]">
            No published revisions yet.
          </div>
        ) : (
          revisions.map((rev, idx) => (
            <div
              key={rev.id}
              className="glass-panel flex flex-col justify-between gap-3 rounded-2xl border border-white/10 p-4 sm:flex-row sm:items-center sm:p-5"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-white/[0.04] text-[#10E86B]">
                  <History className="h-4.5 w-4.5" />
                </span>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-syne text-sm font-bold text-white">
                      #{rev.id} — {rev.summary}
                    </span>
                    {idx === 0 && (
                      <span className="rounded-full bg-[#10E86B]/15 px-2 py-0.5 font-mono-tech text-[9px] uppercase tracking-[0.14em] text-[#10E86B]">
                        Latest
                      </span>
                    )}
                  </div>
                  <div className="font-mono-tech mt-1 text-[11px] text-[#9aa3b8]">
                    Published by {rev.created_by} • {rev.created_at} UTC
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setTarget(rev)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-medium text-white transition hover:border-[#C9A44C]/50 hover:bg-[#C9A44C]/12"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#C9A44C]" />
                Restore
              </button>
            </div>
          ))
        )}
      </div>

      <ConfirmModal
        open={Boolean(target)}
        title={`Restore revision #${target?.id}?`}
        description="This immediately replaces both draft and live website configuration with the selected snapshot and records a new restore revision."
        confirmLabel="Restore Snapshot"
        danger={false}
        onConfirm={async () => {
          if (!target) return;
          const id = target.id;
          setTarget(null);
          await onRestore(id);
        }}
        onCancel={() => setTarget(null)}
      />
    </div>
  );
}
