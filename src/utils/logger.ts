import type { LogEntry, LogLevel } from './types';

const MAX_LOGS = 1000;
const STORAGE_KEY = 'zhihu_analyzer_logs';

export async function log(
  module: string,
  message: string,
  context?: Record<string, unknown>,
): Promise<void> {
  const entry: LogEntry = {
    timestamp: new Date().toISOString(),
    level: 'INFO',
    module,
    message,
    context,
  };

  try {
    const { [STORAGE_KEY]: existing } = await chrome.storage.local.get(STORAGE_KEY);
    const logs: LogEntry[] = existing ?? [];
    logs.push(entry);

    // 环形缓冲区
    if (logs.length > MAX_LOGS) {
      logs.splice(0, logs.length - MAX_LOGS);
    }

    await chrome.storage.local.set({ [STORAGE_KEY]: logs });
  } catch {
    // 静默失败：日志不应阻塞主流程
  }
}

export async function exportLogs(): Promise<string> {
  const { [STORAGE_KEY]: existing } = await chrome.storage.local.get(STORAGE_KEY);
  const logs: LogEntry[] = existing ?? [];

  return logs
    .map(l => `[${l.timestamp}] [${l.level}] [${l.module}] ${l.message}${
      l.context ? ' ' + JSON.stringify(l.context) : ''
    }`)
    .join('\n');
}

export async function clearLogs(): Promise<void> {
  await chrome.storage.local.remove(STORAGE_KEY);
}
