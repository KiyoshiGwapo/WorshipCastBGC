import { useCallback, useEffect, useState } from 'react';
import type { BackupStatus } from '@shared/models';
import { api, isDesktopRuntime } from '@/services/api';
import { errorMessage, toast } from '@/stores/app-store';

/**
 * The backup status and the "copy to USB drive" action, shared by the Backups page and
 * the Dashboard so both say the same thing afterwards.
 */
export function useUsbBackup() {
  const [status, setStatus] = useState<BackupStatus | null>(null);
  const [copying, setCopying] = useState(false);

  const refreshStatus = useCallback(async () => {
    if (!isDesktopRuntime()) return;
    try {
      setStatus(await api.backup.status());
    } catch {
      // The reminder is a hint; listing and copying report their own errors.
      setStatus(null);
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const copyToUsb = async () => {
    setCopying(true);
    try {
      const result = await api.backup.exportTo();
      if (!result) return;
      if (result.otherDrive) {
        toast.success(`Backup copied to ${result.path}`);
      } else {
        toast.warning(
          `Copied to ${result.path}, on the same drive as this laptop's data. Use a USB drive to be safe.`,
        );
      }
      await refreshStatus();
    } catch (error) {
      toast.error(errorMessage(error, 'The backup could not be copied.'));
    } finally {
      setCopying(false);
    }
  };

  return { status, refreshStatus, copying, copyToUsb };
}
