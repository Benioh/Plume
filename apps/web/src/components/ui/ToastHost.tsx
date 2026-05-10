import type { ReactElement } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, CheckCircle2, Info, X, AlertTriangle } from "lucide-react";
import { Spinner } from "./Spinner";
import { useToastStore, type ToastVariant } from "./toast";
import { cn } from "../../lib/cn";

const ICONS: Record<ToastVariant, ReactElement> = {
  info: <Info size={16} color="var(--color-info)" />,
  success: <CheckCircle2 size={16} color="var(--color-success)" />,
  error: <AlertCircle size={16} color="var(--color-danger)" />,
  warning: <AlertTriangle size={16} color="var(--color-warning)" />,
  loading: <Spinner />
};

export function ToastHost() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="toast-host" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={cn("toast", `toast--${t.variant}`)} role="status">
          <span className="toast-icon">{ICONS[t.variant]}</span>
          <span className="toast-message">{t.message}</span>
          <button className="toast-close" aria-label="Dismiss" onClick={() => dismiss(t.id)}>
            <X size={13} />
          </button>
        </div>
      ))}
    </div>,
    document.body
  );
}
