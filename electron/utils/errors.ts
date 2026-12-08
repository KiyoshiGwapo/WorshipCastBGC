/**
 * Central error type used across the main process.
 *
 * Every error that crosses the IPC boundary is converted to an `AppError` with a
 * message that is safe and useful to show a church operator.
 */

export type AppErrorCode =
  | 'VALIDATION'
  | 'NOT_FOUND'
  | 'DATABASE'
  | 'MEDIA_MISSING'
  | 'UNSUPPORTED_MEDIA'
  | 'PORT_IN_USE'
  | 'BACKUP_INVALID'
  | 'IMPORT_INVALID'
  | 'DISPLAY_UNAVAILABLE'
  | 'NETWORK'
  | 'UNKNOWN';

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly details?: unknown;

  constructor(code: AppErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.details = details;
  }
}

/** Convert an unknown thrown value into an AppError. */
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof Error) {
    return new AppError('UNKNOWN', error.message || 'An unexpected error occurred.', error);
  }
  return new AppError('UNKNOWN', String(error ?? 'An unexpected error occurred.'));
}

/**
 * Message safe to display in the UI. Technical context stays in the local log.
 */
export function toUserMessage(error: unknown): string {
  const appError = toAppError(error);
  switch (appError.code) {
    case 'VALIDATION':
      return `The information submitted was not valid: ${appError.message}`;
    case 'NOT_FOUND':
      return appError.message;
    case 'DATABASE':
      return 'The local database could not complete that operation. Your data has not been changed. See the log file for details.';
    case 'MEDIA_MISSING':
      return appError.message;
    case 'UNSUPPORTED_MEDIA':
      return appError.message;
    case 'PORT_IN_USE':
      return appError.message;
    case 'BACKUP_INVALID':
      return appError.message;
    case 'IMPORT_INVALID':
      return appError.message;
    case 'DISPLAY_UNAVAILABLE':
      return appError.message;
    case 'NETWORK':
      return appError.message;
    default:
      return appError.message;
  }
}

export function assertFound<T>(value: T | null | undefined, message: string): T {
  if (value === null || value === undefined) {
    throw new AppError('NOT_FOUND', message);
  }
  return value;
}
