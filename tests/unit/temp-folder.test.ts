import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();

describe('temporary files while building and developing', () => {
  it('go to "Temporary Folders" in the project', () => {
    const printed = execFileSync(
      process.execPath,
      ['scripts/with-temp.mjs', 'node', '-p', '"require(\'node:os\').tmpdir()"'],
      { cwd: root, encoding: 'utf8' },
    );
    expect(printed.trim()).toBe(path.join(root, 'Temporary Folders'));
  });
});
