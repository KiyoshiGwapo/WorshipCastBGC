import clsx from 'clsx';
import {
  BookOpen,
  CalendarDays,
  DatabaseBackup,
  Images,
  LayoutDashboard,
  MonitorPlay,
  Music,
  Palette,
  PanelsTopLeft,
  Settings,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { APP_NAME } from '@shared/constants';

interface NavItem {
  to: string;
  label: string;
  icon: typeof Music;
}

const PRIMARY_NAV: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/songs', label: 'Songs', icon: Music },
  { to: '/bible', label: 'Bible', icon: BookOpen },
  { to: '/presentations', label: 'Presentations', icon: PanelsTopLeft },
  { to: '/media', label: 'Media', icon: Images },
  { to: '/schedules', label: 'Service Schedule', icon: CalendarDays },
  { to: '/themes', label: 'Themes', icon: Palette },
];

const LIVE_NAV: NavItem[] = [
  { to: '/stage-monitor', label: 'Stage Monitor', icon: MonitorPlay },
  { to: '/remote-control', label: 'Remote Control', icon: Smartphone },
];

const SYSTEM_NAV: NavItem[] = [
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/backups', label: 'Backups', icon: DatabaseBackup },
];

/**
 * Module navigation. Adding a feature module means adding one entry here.
 */
export function Sidebar() {
  return (
    <nav className="flex w-[252px] shrink-0 flex-col border-r border-white/[0.06] bg-surface-900">
      <div className="flex items-center gap-2.5 px-4 pb-4 pt-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-accent-400 to-accent-600 text-[#04241b] shadow-glow">
          <Sparkles size={17} />
        </div>
        <div className="min-w-0">
          <p className="truncate text-[13.5px] font-semibold leading-tight tracking-tight">
            {APP_NAME}
          </p>
          <p className="truncate text-[10px] uppercase tracking-[0.16em] text-content-faint">
            Presentation
          </p>
        </div>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-2.5 py-2">
        <NavSection items={PRIMARY_NAV} />
        <NavSection label="Live" items={LIVE_NAV} />
        <NavSection label="System" items={SYSTEM_NAV} />
      </div>

      <div className="m-2.5 flex items-center gap-2 rounded-xl border border-white/[0.06] bg-surface-850 px-3 py-2">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
        <p className="truncate text-[11px] text-content-muted">
          Offline-first · works without internet
        </p>
      </div>
    </nav>
  );
}

function NavSection({ items, label }: { items: NavItem[]; label?: string }) {
  return (
    <div>
      {label ? (
        <p className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-content-faint">
          {label}
        </p>
      ) : null}
      <div className="space-y-0.5">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => clsx('nav-item', isActive && 'nav-item-active')}
          >
            <item.icon size={16} className="shrink-0" />
            <span className="truncate">{item.label}</span>
          </NavLink>
        ))}
      </div>
    </div>
  );
}
