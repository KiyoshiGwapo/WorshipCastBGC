import { BrowserWindow, dialog, type FileFilter } from 'electron';

/** Thin wrappers around Electron dialogs so handlers stay readable. */

function focusedWindow(): BrowserWindow | undefined {
  return BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
}

export async function pickFile(options: {
  title: string;
  filters: FileFilter[];
}): Promise<string | null> {
  const window = focusedWindow();
  const result = window
    ? await dialog.showOpenDialog(window, {
        title: options.title,
        filters: options.filters,
        properties: ['openFile'],
      })
    : await dialog.showOpenDialog({
        title: options.title,
        filters: options.filters,
        properties: ['openFile'],
      });
  if (result.canceled || result.filePaths.length === 0) return null;
  return result.filePaths[0];
}

export async function pickFiles(options: {
  title: string;
  filters: FileFilter[];
}): Promise<string[] | null> {
  const window = focusedWindow();
  const dialogOptions = {
    title: options.title,
    filters: options.filters,
    properties: ['openFile', 'multiSelections'] as Array<'openFile' | 'multiSelections'>,
  };
  const result = window
    ? await dialog.showOpenDialog(window, dialogOptions)
    : await dialog.showOpenDialog(dialogOptions);
  if (result.canceled || result.filePaths.length === 0) return null;
  return result.filePaths;
}

export async function pickDirectory(title: string): Promise<string | null> {
  const window = focusedWindow();
  const dialogOptions = {
    title,
    properties: ['openDirectory', 'createDirectory'] as Array<'openDirectory' | 'createDirectory'>,
  };
  const result = window
    ? await dialog.showOpenDialog(window, dialogOptions)
    : await dialog.showOpenDialog(dialogOptions);
  if (result.canceled || result.filePaths.length === 0) return null;
  return result.filePaths[0];
}

export async function saveFile(options: {
  title: string;
  defaultPath: string;
  filters: FileFilter[];
}): Promise<string | null> {
  const window = focusedWindow();
  const dialogOptions = {
    title: options.title,
    defaultPath: options.defaultPath,
    filters: options.filters,
  };
  const result = window
    ? await dialog.showSaveDialog(window, dialogOptions)
    : await dialog.showSaveDialog(dialogOptions);
  if (result.canceled || !result.filePath) return null;
  return result.filePath;
}

export async function confirm(options: {
  title: string;
  message: string;
  detail: string;
  confirmLabel: string;
}): Promise<boolean> {
  const window = focusedWindow();
  const dialogOptions = {
    type: 'warning' as const,
    buttons: ['Cancel', options.confirmLabel],
    defaultId: 1,
    cancelId: 0,
    title: options.title,
    message: options.message,
    detail: options.detail,
  };
  const result = window
    ? await dialog.showMessageBox(window, dialogOptions)
    : await dialog.showMessageBox(dialogOptions);
  return result.response === 1;
}
