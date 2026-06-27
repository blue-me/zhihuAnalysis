import { describe, it, expect, beforeEach } from 'vitest';
import { log, exportLogs, clearLogs } from '../../src/utils/logger';

describe('logger', () => {
  beforeEach(async () => {
    await clearLogs();
  });

  it('writes and reads a log entry', async () => {
    await log('test', 'hello', { count: 1 });
    const output = await exportLogs();
    expect(output).toContain('[test] hello');
    expect(output).toContain('"count":1');
  });

  it('ring buffer wraps after 1000 entries', async () => {
    for (let i = 0; i < 1001; i++) {
      await log('test', `entry-${i}`);
    }
    const output = await exportLogs();
    expect(output).not.toContain('entry-0');  // 最旧的一条被覆盖
    expect(output).toContain('entry-1000');   // 最新一条保留
  });
});
