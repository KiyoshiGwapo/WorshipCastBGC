import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { IPC, IPC_EVENTS } from '../../shared/channels';

/**
 * The preload script repeats the IPC channel names because it runs in a sandboxed
 * context with no bundler runtime. This test is the guard that keeps the two lists in
 * sync: a channel added to shared/channels.ts without the preload fails here, and so
 * does a stale channel left behind in the preload.
 */

function sharedChannelValues(): string[] {
  const commands = Object.values(IPC).flatMap((group) =>
    Object.values(group as Record<string, string>),
  );
  return [...commands, ...Object.values(IPC_EVENTS)];
}

function preloadChannelValues(): string[] {
  const file = path.join(process.cwd(), 'electron', 'preload', 'index.ts');
  const source = fs.readFileSync(file, 'utf8');
  // Commands and events share one lookup table in the preload.
  const start = source.indexOf('const CH = {');
  const end = source.indexOf('};', start);
  expect(start).toBeGreaterThan(-1);
  expect(end).toBeGreaterThan(start);
  const block = source.slice(start, end);
  return [...block.matchAll(/([A-Za-z0-9_]+):\s*'([^']+)'/g)].map((match) => match[2]);
}

describe('preload channel list', () => {
  it('exposes every IPC channel from shared/channels.ts', () => {
    const shared = sharedChannelValues();
    const preload = preloadChannelValues();
    const missing = shared.filter((channel) => !preload.includes(channel));
    expect(missing).toEqual([]);
  });

  it('does not define channels that no longer exist in shared/channels.ts', () => {
    const shared = sharedChannelValues();
    const preload = preloadChannelValues();
    const extra = preload.filter((channel) => !shared.includes(channel));
    expect(extra).toEqual([]);
  });

  it('has no duplicate channel names', () => {
    const preload = preloadChannelValues();
    expect(new Set(preload).size).toBe(preload.length);
  });
});
