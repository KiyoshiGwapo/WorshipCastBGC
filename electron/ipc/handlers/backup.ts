import path from 'node:path';
import { IPC } from '../../../shared/channels';
import type { AppContext } from '../../types/context';
import { confirm, pickDirectory } from '../../utils/dialogs';
import { AppError } from '../../utils/errors';
import { backupPathSchema } from '../schemas';
import { handleIpc } from '../validate';

/** Local backup and restore. A restore always asks for confirmation first. */
export function registerBackupHandlers(context: AppContext): void {
  const backup = context.services.backup;

  handleIpc(IPC.backup.create, null, () => backup.createBackup());

  handleIpc(IPC.backup.list, null, () => backup.listBackups());

  handleIpc(IPC.backup.validate, backupPathSchema, ({ backupPath }) =>
    backup.validateBackup(backupPath),
  );

  handleIpc(IPC.backup.exportTo, null, async () => {
    const backups = backup.listBackups();
    if (backups.length === 0) {
      throw new AppError('NOT_FOUND', 'Create a backup before exporting one.');
    }
    const target = await pickDirectory('Choose where to copy the backup');
    if (!target) return null;
    const exported = backup.exportBackupTo(backups[0].path, target);
    return exported;
  });

  handleIpc(IPC.backup.restore, backupPathSchema, async ({ backupPath }) => {
    const validation = backup.validateBackup(backupPath);
    if (!validation.valid) {
      throw new AppError('BACKUP_INVALID', `This backup cannot be restored. ${validation.message}`);
    }
    const confirmed = await confirm({
      title: 'Restore backup',
      message: 'Replace all current songs, presentations, schedules and media?',
      detail:
        `WorshipCastBGC will close and reopen with the data from:\n${path.basename(backupPath)}\n\n` +
        'Your current media folder is kept as a safety copy (media-before-restore-*), but the ' +
        'database will be replaced. This cannot be undone from inside the app.',
      confirmLabel: 'Restore and restart',
    });
    if (!confirmed) return;

    // The service closes the database and restarts the app; see app-lifecycle.
    backup.restoreBackup(backupPath);
  });
}
