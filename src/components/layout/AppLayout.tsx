import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { RightPanel } from './RightPanel';
import { ToastHost } from '@/components/feedback/ToastHost';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';

/**
 * Operator workspace shell: module sidebar, the active module, and the live panel.
 * The layout is fluid so it works from a 1180px laptop up to a large desk monitor.
 */
export function AppLayout() {
  useKeyboardShortcuts();

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-surface-950">
      <Sidebar />
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Outlet />
      </main>
      <RightPanel />
      <ToastHost />
    </div>
  );
}
