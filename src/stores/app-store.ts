import { create } from 'zustand';

export type ToastKind = 'info' | 'success' | 'error' | 'warning';

export interface Toast {
  id: string;
  kind: ToastKind;
  message: string;
}

interface AppState {
  toasts: Toast[];
  sidebarCollapsed: boolean;
  pushToast: (kind: ToastKind, message: string) => void;
  dismissToast: (id: string) => void;
  toggleSidebar: () => void;
}

let toastCounter = 0;

/**
 * Global UI state: toast notifications and the sidebar preference.
 * Feature state lives in each feature's own store.
 */
export const useAppStore = create<AppState>((set) => ({
  toasts: [],
  sidebarCollapsed: false,

  pushToast: (kind, message) => {
    toastCounter += 1;
    const id = `toast-${toastCounter}`;
    set((state) => ({ toasts: [...state.toasts, { id, kind, message }] }));
    // Errors stay longer because the operator may need to read them.
    const timeout = kind === 'error' ? 8000 : 4000;
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }));
    }, timeout);
  },

  dismissToast: (id) =>
    set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),

  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
}));

/** Toast helpers usable outside React components. */
export const toast = {
  info: (message: string) => useAppStore.getState().pushToast('info', message),
  success: (message: string) => useAppStore.getState().pushToast('success', message),
  warning: (message: string) => useAppStore.getState().pushToast('warning', message),
  error: (message: string) => useAppStore.getState().pushToast('error', message),
};

/** Turn an unknown thrown value into a readable message for a toast. */
export function errorMessage(error: unknown, fallback = 'Something went wrong.'): string {
  if (error instanceof Error && error.message.trim().length > 0) return error.message;
  if (typeof error === 'string' && error.trim().length > 0) return error;
  return fallback;
}
