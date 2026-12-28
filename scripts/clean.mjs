#!/usr/bin/env node
/**
 * Remove build output so the next build starts from a clean state.
 * User data (%APPDATA%/WorshipCastBGC) is never touched.
 */
import { rm } from 'node:fs/promises';

const targets = [
  'dist',
  'out',
  'release',
  'coverage',
  'playwright-report',
  'test-results',
  'Temporary Folders',
];

for (const target of targets) {
  await rm(target, { recursive: true, force: true });
  console.log(`removed ${target}`);
}
