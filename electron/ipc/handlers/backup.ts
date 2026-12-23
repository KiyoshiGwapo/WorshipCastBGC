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

  handleIpc(IPC.backup.status, null, () => backup.status());

  handleIpc(IPC.backup.exportTo, null, async () => {
    // Copying gigabytes of media holds up the slide controls until it is done.
    if (context.services.live.getState().isLive) {
      throw new AppError(
        'BACKUP_INVALID',
        'Slides are on screen now, and copying can freeze the controls. Press End slides first, or copy after the service.',
      );
    }
    const target = await pickDirectory('Choose your USB drive or another folder');
    return target ? backup.exportTo(target) : null;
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
        `${validation.message}\n\n` +
        'Your current data is kept as a backup first. To undo, restore the backup marked ' +
        '"Before a restore" on the Backups page.',
      confirmLabel: 'Restore and restart',
    });
    if (!confirmed) return;

    // The service closes the database and restarts the app; see app-lifecycle.
    backup.restoreBackup(backupPath);
  });
}
