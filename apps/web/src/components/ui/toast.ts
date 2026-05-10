import { create } from "zustand";

export type ToastVariant = "info" | "success" | "error" | "warning" | "loading";

export type ToastEntry = {
  id: string;
  variant: ToastVariant;
  message: string;
  duration: number;
};

type ToastState = {
  toasts: ToastEntry[];
  push(entry: Omit<ToastEntry, "id" | "duration"> & { id?: string; duration?: number }): string;
  dismiss(id: string): void;
  clear(): void;
};

const DEFAULT_DURATION: Record<ToastVariant, number> = {
  info: 3500,
  success: 2800,
  error: 5000,
  warning: 4000,
  loading: 0
};

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  push(entry) {
    const id = entry.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const duration = entry.duration ?? DEFAULT_DURATION[entry.variant];
    const next: ToastEntry = { id, variant: entry.variant, message: entry.message, duration };
    set({ toasts: [...get().toasts.filter((t) => t.id !== id), next] });
    if (duration > 0) {
      window.setTimeout(() => get().dismiss(id), duration);
    }
    return id;
  },
  dismiss(id) {
    set({ toasts: get().toasts.filter((t) => t.id !== id) });
  },
  clear() {
    set({ toasts: [] });
  }
}));

export const toast = {
  info(message: string, options: { id?: string; duration?: number } = {}) {
    return useToastStore.getState().push({ variant: "info", message, ...options });
  },
  success(message: string, options: { id?: string; duration?: number } = {}) {
    return useToastStore.getState().push({ variant: "success", message, ...options });
  },
  error(message: string, options: { id?: string; duration?: number } = {}) {
    return useToastStore.getState().push({ variant: "error", message, ...options });
  },
  warning(message: string, options: { id?: string; duration?: number } = {}) {
    return useToastStore.getState().push({ variant: "warning", message, ...options });
  },
  loading(message: string, options: { id?: string } = {}) {
    return useToastStore.getState().push({ variant: "loading", message, duration: 0, ...options });
  },
  dismiss(id: string) {
    useToastStore.getState().dismiss(id);
  },
  clear() {
    useToastStore.getState().clear();
  }
};
