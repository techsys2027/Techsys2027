import React, { createContext, useCallback, useContext, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

type ToastKind = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ToastContextValue {
  push: (message: string, kind?: ToastKind) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const push = useCallback((message: string, kind: ToastKind = 'success') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setItems((prev) => [...prev.slice(-3), { id, kind, message }]);
    const duration = kind === 'error' ? 5800 : 3600;
    window.setTimeout(() => {
      setItems((prev) => prev.filter((item) => item.id !== id));
    }, duration);
  }, []);

  const dismiss = (id: number) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div className="pointer-events-none fixed left-4 right-4 top-4 z-[350] flex flex-col gap-2.5 sm:bottom-16 sm:left-auto sm:right-5 sm:top-auto sm:w-full sm:max-w-sm">
        <AnimatePresence>
          {items.map((item) => {
            const Icon =
              item.kind === 'success'
                ? CheckCircle2
                : item.kind === 'error'
                ? AlertTriangle
                : Info;
            const isError = item.kind === 'error';
            const borderColor = isError
              ? 'rgba(239, 68, 68, 0.7)'
              : item.kind === 'success'
              ? 'rgba(16, 232, 107, 0.55)'
              : 'rgba(11, 138, 66, 0.6)';
            const bgColor = isError
              ? 'rgba(38, 8, 8, 0.96)'
              : 'rgba(6, 12, 9, 0.95)';
            const iconColor = isError
              ? '#f87171'
              : item.kind === 'success'
              ? '#10E86B'
              : '#4ade80';
            return (
              <motion.div
                key={item.id}
                role={isError ? 'alert' : 'status'}
                aria-live={isError ? 'assertive' : 'polite'}
                initial={{ opacity: 0, y: -12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.95 }}
                className="pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-[0_14px_40px_rgba(0,0,0,0.85)] backdrop-blur-xl"
                style={{ borderColor, backgroundColor: bgColor }}
              >
                <Icon className="mt-0.5 h-4 w-4 shrink-0" style={{ color: iconColor }} />
                <span className={`flex-1 leading-snug ${isError ? 'font-medium text-red-100' : 'text-white/95'}`}>
                  {item.message}
                </span>
                <button
                  type="button"
                  onClick={() => dismiss(item.id)}
                  className="shrink-0 text-white/50 transition hover:text-white"
                  aria-label="Dismiss notification"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
