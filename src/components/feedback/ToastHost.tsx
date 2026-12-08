import clsx from 'clsx';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useAppStore, type ToastKind } from '@/stores/app-store';

const ICONS = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  error: XCircle,
} satisfies Record<ToastKind, typeof Info>;

const COLORS: Record<ToastKind, string> = {
  info: 'border-surface-600 text-content',
  success: 'border-ok-500/40 text-ok-400',
  warning: 'border-amber-500/40 text-amber-300',
  error: 'border-live-500/50 text-live-400',
};

/** Toast notifications rendered in the bottom-right corner. */
export function ToastHost() {
  const toasts = useAppStore((state) => state.toasts);
  const dismiss = useAppStore((state) => state.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-80 flex-col gap-2">
      {toasts.map((toast) => {
        const Icon = ICONS[toast.kind];
        return (
          <div
            key={toast.id}
            role="status"
            className={clsx(
              'pointer-events-auto flex items-start gap-2 rounded-lg border bg-surface-850/95 px-3 py-2 text-sm shadow-panel backdrop-blur animate-fade-in',
              COLORS[toast.kind],
            )}
          >
            <Icon size={16} className="mt-0.5 shrink-0" />
            <p className="flex-1 whitespace-pre-line break-words text-content">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              className="rounded p-0.5 text-content-faint hover:text-content"
              aria-label="Dismiss notification"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
