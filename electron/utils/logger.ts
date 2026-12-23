import fs from 'node:fs';
import path from 'node:path';

export type LogLevel = 'error' | 'warn' | 'info' | 'debug';

const LEVEL_WEIGHT: Record<LogLevel, number> = { error: 0, warn: 1, info: 2, debug: 3 };
const MAX_LOG_BYTES = 2 * 1024 * 1024;

interface LoggerConfig {
  filePath: string | null;
  level: LogLevel;
}

const config: LoggerConfig = {
  filePath: null,
  level: (process.env.WC_LOG_LEVEL as LogLevel) || 'info',
};

/**
 * Point the logger at a file. Called once during application startup; tests can
 * leave it unconfigured so nothing is written to disk.
 */
export function configureLogger(options: { filePath?: string | null; level?: LogLevel }): void {
  if (options.filePath !== undefined) {
    config.filePath = options.filePath;
    if (config.filePath) {
      fs.mkdirSync(path.dirname(config.filePath), { recursive: true });
    }
  }
  if (options.level) config.level = options.level;
}

export function getConfiguredLogPath(): string | null {
  return config.filePath;
}

function shouldLog(level: LogLevel): boolean {
  return LEVEL_WEIGHT[level] <= LEVEL_WEIGHT[config.level];
}

function rotateIfNeeded(filePath: string): void {
  try {
    const stat = fs.statSync(filePath);
    if (stat.size < MAX_LOG_BYTES) return;
    const backup = `${filePath}.1`;
    fs.rmSync(backup, { force: true });
    fs.renameSync(filePath, backup);
  } catch {
    // Rotating is best-effort; a missing file simply means there is nothing to rotate.
  }
}

function write(level: LogLevel, scope: string, message: string, details?: unknown): void {
  if (!shouldLog(level)) return;
  const timestamp = new Date().toISOString();
  let line = `[${timestamp}] ${level.toUpperCase()} [${scope}] ${message}`;
  if (details !== undefined) {
    line += ` ${formatDetails(details)}`;
  }

  const consoleMethod =
    level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;
  consoleMethod(line);

  if (!config.filePath) return;
  try {
    rotateIfNeeded(config.filePath);
    fs.appendFileSync(config.filePath, `${line}\n`, 'utf8');
  } catch {
    // Never let a logging failure crash the app.
  }
}

function formatDetails(details: unknown): string {
  if (details instanceof Error) {
    return `${details.name}: ${details.message}${details.stack ? `\n${details.stack}` : ''}`;
  }
  try {
    return JSON.stringify(details);
  } catch {
    return String(details);
  }
}

export interface Logger {
  error(message: string, details?: unknown): void;
  warn(message: string, details?: unknown): void;
  info(message: string, details?: unknown): void;
  debug(message: string, details?: unknown): void;
  child(scope: string): Logger;
}

/** Create a logger scoped to one module, e.g. `createLogger('songs')`. */
export function createLogger(scope: string): Logger {
  return {
    error: (message, details) => write('error', scope, message, details),
    warn: (message, details) => write('warn', scope, message, details),
    info: (message, details) => write('info', scope, message, details),
    debug: (message, details) => write('debug', scope, message, details),
    child: (childScope) => createLogger(`${scope}:${childScope}`),
  };
}
