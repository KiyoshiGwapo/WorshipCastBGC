import { createHashRouter } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { DashboardPage } from '@/features/dashboard';
import { SongsPage } from '@/features/songs';
import { BiblePage } from '@/features/bible';
import { PresentationsPage, PresentationEditorPage } from '@/features/presentations';
import { MediaPage } from '@/features/media';
import { SchedulesPage } from '@/features/schedules';
import { ThemesPage } from '@/features/themes';
import { StageMonitorPage } from '@/features/stage-monitor';
import { RemoteControlPage } from '@/features/remote-control';
import { SettingsPage } from '@/features/settings';
import { BackupsPage } from '@/features/backups';
import { ProjectorPage } from '@/features/projector/ProjectorPage';
import { StagePage } from '@/features/stage-monitor/StagePage';

/**
 * Hash routing is required because the packaged app is loaded from file://.
 * The projector and stage routes are full-window surfaces with no chrome.
 */
export const router = createHashRouter([
  { path: '/projector', element: <ProjectorPage /> },
  { path: '/stage', element: <StagePage /> },
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'dashboard', element: <DashboardPage /> },
      { path: 'songs', element: <SongsPage /> },
      { path: 'bible', element: <BiblePage /> },
      { path: 'presentations', element: <PresentationsPage /> },
      { path: 'presentations/:id', element: <PresentationEditorPage /> },
      { path: 'media', element: <MediaPage /> },
      { path: 'schedules', element: <SchedulesPage /> },
      { path: 'themes', element: <ThemesPage /> },
      { path: 'stage-monitor', element: <StageMonitorPage /> },
      { path: 'remote-control', element: <RemoteControlPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: 'backups', element: <BackupsPage /> },
    ],
  },
]);
