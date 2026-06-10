import { X } from 'lucide-react';

export default function ToastStack({ toasts, onDismiss }) {
  if (!toasts?.length) return null;

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto animate-fade-in-up flex items-start gap-3 rounded-xl border border-indigo-100 bg-white px-4 py-3 shadow-lg shadow-indigo-200/40"
          role="status"
        >
          <div className="min-w-0 flex-1 text-left">
            <p className="text-sm font-semibold text-slate-900">{toast.title}</p>
            {toast.body && (
              <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">{toast.body}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            className="shrink-0 rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Dismiss"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
