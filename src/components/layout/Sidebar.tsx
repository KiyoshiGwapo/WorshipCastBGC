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
    <nav className="flex w-60 shrink-0 flex-col border-r border-surface-700 bg-surface-900">
      <div className="flex items-center gap-2 border-b border-surface-700 px-4 py-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-500 text-surface-950">
          <Sparkles size={17} />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold leading-tight">{APP_NAME}</p>
          <p className="truncate text-[10px] uppercase tracking-widest text-content-faint">
            Presentation
          </p>
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-2 py-3">
        <NavSection items={PRIMARY_NAV} />
        <div>
          <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-content-faint">
            Live
          </p>
          <NavSection items={LIVE_NAV} />
        </div>
        <div>
          <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-widest text-content-faint">
            System
          </p>
          <NavSection items={SYSTEM_NAV} />
        </div>
      </div>

      <div className="border-t border-surface-700 px-3 py-2 text-[10px] text-content-faint">
        Offline-first · Works without internet
      </div>
    </nav>
  );
}

function NavSection({ items }: { items: NavItem[] }) {
  return (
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
  );
}
