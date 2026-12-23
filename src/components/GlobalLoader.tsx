import { useEffect, useState } from 'react';

type Listener = (count: number) => void;

let activeCount = 0;
const listeners = new Set<Listener>();

function emit() {
  for (const listener of listeners) {
    listener(activeCount);
  }
}

export function beginGlobalLoad() {
  activeCount += 1;
  emit();
}

export function endGlobalLoad() {
  activeCount = Math.max(0, activeCount - 1);
  emit();
}

export function GlobalLoader() {
  const [count, setCount] = useState(activeCount);

  useEffect(() => {
    const handler: Listener = (next) => setCount(next);
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, []);

  if (count <= 0) return null;

  return (
    <div
      role="status"
      aria-live="assertive"
      aria-busy="true"
      className="fixed inset-0 z-[9999] flex cursor-wait select-none items-center justify-center bg-black/70 px-6 backdrop-blur-sm"
    >
      <div className="w-full max-w-xs rounded-2xl border border-[#10E86B]/35 bg-[#070d0a]/95 p-6 text-center shadow-[0_0_50px_rgba(16,232,107,0.2)]">
        <div className="relative mx-auto h-12 w-12">
          <div className="absolute inset-0 rounded-full border-2 border-[#10E86B]/20" />
          <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-[#10E86B] border-r-[#C9A44C]" />
        </div>
        <p className="font-mono-tech mt-4 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#10E86B]">
          Processing...
        </p>
        <p className="mt-1.5 text-xs text-[#b8c4be]">
          Please wait while your request completes.
        </p>
        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full w-2/3 rounded-full"
            style={{
              background: 'linear-gradient(90deg, #10E86B, #C9A44C, #10E86B)',
              animation: 'global-loader-slide 1.15s ease-in-out infinite',
            }}
          />
        </div>
      </div>
    </div>
  );
}
