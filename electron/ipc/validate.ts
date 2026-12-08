import { app, ipcMain, type IpcMainInvokeEvent } from 'electron';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { z, ZodTypeAny } from 'zod';
import { AppError, toUserMessage } from '../utils/errors';
import { createLogger } from '../utils/logger';
import { devServerUrl, isDevelopment } from '../main/security';

const log = createLogger('ipc');

type IpcHandler<TInput, TResult> = (
  input: TInput,
  event: IpcMainInvokeEvent,
) => TResult | Promise<TResult>;

/**
 * Register one IPC handler with argument validation and centralised error handling.
 *
 * Renderers only ever receive a short, human readable message; the full stack trace
 * stays in the local log file.
 */
export function handleIpc<TSchema extends ZodTypeAny, TResult>(
  channel: string,
  schema: TSchema,
  handler: IpcHandler<z.output<TSchema>, TResult>,
): void;
export function handleIpc<TResult>(
  channel: string,
  schema: null,
  handler: IpcHandler<undefined, TResult>,
): void;
export function handleIpc(
  channel: string,
  schema: ZodTypeAny | null,
  handler: (input: never, event: IpcMainInvokeEvent) => unknown,
): void {
  const invokeHandler = handler as unknown as IpcHandler<unknown, unknown>;
  ipcMain.handle(channel, async (event, raw: unknown) => {
    try {
      assertTrustedSender(event);
      const input = schema ? schema.parse(raw) : undefined;
      return await invokeHandler(input, event);
    } catch (error) {
      log.error(`IPC ${channel} failed`, error);
      // Electron only transmits the message across the bridge.
      throw new Error(toUserMessage(error));
    }
  });
}

/**
 * Only our own renderer may call IPC. In development that is the Vite dev server;
 * in a packaged build it must be the bundled dist/index.html.
 */
function assertTrustedSender(event: IpcMainInvokeEvent): void {
  const url = event.senderFrame?.url ?? '';
  if (isDevelopment()) {
    if (!url.startsWith(devServerUrl())) {
      throw new AppError('VALIDATION', 'Blocked an IPC call from an unexpected window.');
    }
    return;
  }

  const rendererRoot = pathToFileURL(path.join(app.getAppPath(), 'dist', path.sep)).href;
  if (!url.startsWith(rendererRoot)) {
    throw new AppError('VALIDATION', 'Blocked an IPC call from an unexpected window.');
  }
}
