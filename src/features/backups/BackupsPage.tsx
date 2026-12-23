import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  HardDriveDownload,
  RotateCcw,
  ShieldCheck,
  Usb,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { BackupEntry, BackupKind } from '@shared/models';
import type { BackupValidation } from '@shared/api';
import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { api } from '@/services/api';
import { errorMessage, toast } from '@/stores/app-store';
import { useSettingsStore } from '@/stores/settings-store';
import { formatBytes, formatDateTime } from '@/utils/format';
import { useUsbBackup } from './useUsbBackup';

const KIND_LABEL: Record<BackupKind, string> = {
  manual: 'Made by you',
  automatic: 'Made when the app closed',
  'before-restore': 'Before a restore',
};

/** Local backup and restore workspace. */
export function BackupsPage() {
  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [validation, setValidation] = useState<{
    entry: BackupEntry;
    result: BackupValidation;
  } | null>(null);
  const appInfo = useSettingsStore((state) => state.appInfo);
  const { status, refreshStatus, copying, copyToUsb } = useUsbBackup();
  const working = busy || copying;
  // A good database with missing media files is neither verified nor unusable.
  const incomplete = validation?.result.valid && validation.result.message !== 'Backup verified.';

  const refresh = async () => {
    try {
      setBackups(await api.backup.list());
    } catch (error) {
      toast.error(errorMessage(error, 'Backups could not be listed.'));
    }
  };

  useEffect(() => {
    void refresh();
    void useSettingsStore.getState().load();
  }, []);

  const createBackup = async () => {
    setBusy(true);
    try {
      const result = await api.backup.create();
      if (result.skippedMedia.length > 0) {
        toast.warning(
          `Backup made, but ${result.skippedMedia.length} media file(s) were not saved. Close other programs and try again.`,
        );
      } else {
        toast.success(
          `Backup created (${formatBytes(result.databaseBytes)}, ${result.mediaFiles} media file(s)${
            result.verified ? ', verified' : ''
          }).`,
        );
      }
      await refresh();
      await refreshStatus();
    } catch (error) {
      toast.error(errorMessage(error, 'The backup could not be created.'));
    } finally {
      setBusy(false);
    }
  };

  const validate = async (entry: BackupEntry) => {
    try {
      const result = await api.backup.validate(entry.path);
      setValidation({ entry, result });
    } catch (error) {
      toast.error(errorMessage(error, 'That backup could not be checked.'));
    }
  };

  const restore = async (entry: BackupEntry) => {
    setBusy(true);
    try {
      await api.backup.restore(entry.path);
      // A successful restore closes and relaunches the app, so nothing runs after this.
    } catch (error) {
      toast.error(errorMessage(error, 'The backup could not be restored.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageHeader
        title="Backups"
        subtitle="Local copies of the database and media library — no cloud account required"
        actions={
          <>
            <Button
              size="sm"
              variant="secondary"
              icon={<Usb size={14} />}
              disabled={working}
              onClick={() => void copyToUsb()}
            >
              {copying ? 'Copying…' : 'Copy to USB drive'}
            </Button>
            <Button
              size="sm"
              variant="primary"
              icon={<HardDriveDownload size={14} />}
              disabled={working}
              onClick={() => void createBackup()}
            >
              {busy ? 'Creating…' : 'Create backup'}
            </Button>
          </>
        }
      />

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <div className="mx-auto max-w-4xl space-y-4">
          {status?.externalCopyDue ? (
            <div className="flex gap-3 rounded-xl border border-warn-500/50 bg-warn-500/20 p-4 text-xs text-warn-300">
              <AlertTriangle size={18} className="shrink-0" />
              <div>
                <p className="text-sm font-semibold">Copy your backup to a USB drive</p>
                <p className="mt-1">
                  Your newest backups are on this laptop only. If it is lost or breaks, they are
                  lost with it.
                </p>
                <p className="mt-1">
                  {status.lastExternalCopyAt
                    ? `Last copy to another drive: ${formatDateTime(status.lastExternalCopyAt)}`
                    : 'No copy has been made to another drive yet.'}
                </p>
              </div>
            </div>
          ) : null}

          <div className="card p-4 text-xs text-content-muted">
            <p className="flex items-center gap-2 text-sm font-semibold text-content">
              <ShieldCheck size={15} className="text-accent-400" /> What is included
            </p>
            <p className="mt-1">
              Each backup is a folder with a verified copy of the SQLite database plus your managed
              media. The active database is read, never moved, so a failed backup cannot damage the
              live installation.
            </p>
            <p className="mt-2">
              When you close the app after changing something, it makes a backup by itself and keeps
              the last 5 of those.
            </p>
            <p className="mt-2 text-content-faint">
              Backups are stored in the application data folder:
              <span className="ml-1 text-content">{appInfo?.dataDirectory ?? '—'}\backups</span>
            </p>
          </div>

          {backups.length === 0 ? (
            <EmptyState
              icon={Archive}
              title="No backups yet"
              description="Create a backup before a service or before installing an update. Then use Copy to USB drive so it is not only on this laptop."
              action={
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => void createBackup()}
                  disabled={working}
                >
                  Create the first backup
                </Button>
              }
            />
          ) : (
            <ul className="space-y-2">
              {backups.map((entry) => (
                <li key={entry.path} className="card flex items-center gap-3 p-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-800 text-accent-400">
                    <Archive size={16} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{entry.fileName}</p>
                    <p className="text-caption text-content-faint">
                      {KIND_LABEL[entry.kind]} · {formatDateTime(entry.createdAt)} ·{' '}
                      {formatBytes(entry.sizeBytes)}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1.5">
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={<CheckCircle2 size={13} />}
                      disabled={working}
                      onClick={() => void validate(entry)}
                    >
                      Verify
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={<RotateCcw size={13} />}
                      disabled={working}
                      onClick={() => void restore(entry)}
                    >
                      Restore
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {validation ? (
            <div
              className={
                incomplete
                  ? 'rounded-xl border border-warn-500/50 bg-warn-500/20 p-3 text-xs'
                  : validation.result.valid
                    ? 'rounded-xl border border-accent-500/40 bg-accent-500/10 p-3 text-xs'
                    : 'rounded-xl border border-live-500/40 bg-live-500/10 p-3 text-xs'
              }
            >
              <p className="font-semibold">
                {validation.entry.fileName}:{' '}
                {incomplete ? 'incomplete' : validation.result.valid ? 'valid' : 'invalid'}
              </p>
              <p className="mt-1 text-content-muted">{validation.result.message}</p>
              <p className="mt-1 text-content-faint">
                Database size: {formatBytes(validation.result.databaseBytes)}
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
