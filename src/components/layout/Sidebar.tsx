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
  WifiOff,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { APP_NAME } from '@shared/constants';
import logo from '@/assets/logo.svg';

interface NavItem {
  to: string;
  label: string;
  icon: typeof Music;
  /** The section color, the same one its Dashboard tile has. */
  color?: string;
}

const PRIMARY_NAV: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/songs', label: 'Songs', icon: Music, color: 'text-icon-songs' },
  { to: '/bible', label: 'Bible', icon: BookOpen, color: 'text-icon-bible' },
  { to: '/presentations', label: 'Presentations', icon: PanelsTopLeft, color: 'text-icon-slides' },
  { to: '/media', label: 'Media', icon: Images, color: 'text-icon-media' },
  { to: '/schedules', label: 'Services', icon: CalendarDays, color: 'text-icon-service' },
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
        {/* Decorative: the app name is right beside it. */}
        <img src={logo} alt="" className="h-11 w-11 shrink-0" />
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold leading-tight tracking-tight">
            {APP_NAME}
          </p>
          <p className="truncate text-caption text-content-faint">Church presentation</p>
        </div>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-2.5 py-2">
        <NavSection items={PRIMARY_NAV} />
        <NavSection label="Live" items={LIVE_NAV} />
        <NavSection label="System" items={SYSTEM_NAV} />
      </div>

      <div className="m-2.5 flex items-center gap-2 rounded-xl border border-white/[0.06] bg-surface-850 px-3 py-2">
        <WifiOff size={14} className="shrink-0 text-content-faint" />
        <p className="truncate text-caption text-content-muted">Works without internet</p>
      </div>
    </nav>
  );
}

function NavSection({ items, label }: { items: NavItem[]; label?: string }) {
  return (
    <div>
      {label ? (
        <p className="mb-1 px-3 text-caption font-semibold text-content-faint">{label}</p>
      ) : null}
      <div className="space-y-0.5">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => clsx('nav-item', isActive && 'nav-item-active')}
          >
            <item.icon size={19} className={clsx('shrink-0', item.color)} />
            <span className="truncate">{item.label}</span>
          </NavLink>
        ))}
      </div>
    </div>
  );
}
