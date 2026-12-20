/**
 * ScriptFlow Structured Logger
 * Replaces console.log/error/warn with JSON-structured logs for production monitoring.
 * Step 3: Establish Telemetry
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogEntry {
  timestamp: string;
  level: LogLevel;
  module: string;
  message: string;
  data?: Record<string, unknown>;
  durationMs?: number;
  requestId?: string;
}

const LOG_LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

const currentLevel = (process.env.LOG_LEVEL || 'info') as LogLevel;

function shouldLog(level: LogLevel): boolean {
  return LOG_LEVEL_PRIORITY[level] >= LOG_LEVEL_PRIORITY[currentLevel];
}

function formatEntry(entry: LogEntry): string {
  if (process.env.LOG_FORMAT === 'json') {
    return JSON.stringify(entry);
  }
  const ts = entry.timestamp;
  const prefix = `[${ts}] [${entry.level.toUpperCase()}] [${entry.module}]`;
  const dataStr = entry.data ? ` ${JSON.stringify(entry.data)}` : '';
  const durStr = entry.durationMs != null ? ` (${entry.durationMs}ms)` : '';
  return `${prefix} ${entry.message}${dataStr}${durStr}`;
}

export function createLogger(module: string) {
  const log = (level: LogLevel, message: string, data?: Record<string, unknown>) => {
    if (!shouldLog(level)) return;
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      module,
      message,
      ...data,
    };
    const output = formatEntry(entry);
    if (level === 'error') console.error(output);
    else if (level === 'warn') console.warn(output);
    else console.log(output);
  };

  return {
    debug: (msg: string, data?: Record<string, unknown>) => log('debug', msg, data),
    info: (msg: string, data?: Record<string, unknown>) => log('info', msg, data),
    warn: (msg: string, data?: Record<string, unknown>) => log('warn', msg, data),
    error: (msg: string, data?: Record<string, unknown>) => log('error', msg, data),
    timer: () => {
      const start = Date.now();
      return {
        done: (msg: string, data?: Record<string, unknown>) => {
          log('info', msg, { ...data, durationMs: Date.now() - start });
        },
      };
    },
  };
}

export const logger = createLogger('app');
