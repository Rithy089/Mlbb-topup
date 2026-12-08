import { CheckCircle2, Info, AlertCircle, X } from "lucide-react";

export interface ToastItem {
  id: string;
  message: string;
  variant?: "success" | "info" | "error";
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed top-20 right-4 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2"
    >
      {toasts.map((toast) => {
        const variant = toast.variant ?? "info";
        const styles =
          variant === "success"
            ? "border-emerald-400/40 bg-[#0D231E]/95 text-emerald-100"
            : variant === "error"
              ? "border-rose-400/40 bg-[#281218]/95 text-rose-100"
              : "border-cyan-400/40 bg-[#0E1E30]/95 text-cyan-100";

        const Icon =
          variant === "success"
            ? CheckCircle2
            : variant === "error"
              ? AlertCircle
              : Info;

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-xs sm:text-sm font-medium shadow-xl backdrop-blur-md animate-fade-in ${styles}`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Icon className="h-5 w-5 shrink-0" />
              <span className="break-words">{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Close"
              className="shrink-0 rounded-md p-1 opacity-70 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
