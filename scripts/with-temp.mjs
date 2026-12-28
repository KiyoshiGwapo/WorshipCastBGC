/**
 * Run a build or development command with its temporary files inside the project, in
 * "Temporary Folders". The installed app is not affected: it keeps the Windows temp folder.
 *
 *   node scripts/with-temp.mjs vite build
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const folder = fileURLToPath(new URL('../Temporary Folders', import.meta.url));
mkdirSync(folder, { recursive: true });

// The shell is needed to start tools such as vite, and it splits on spaces again.
const command = process.argv
  .slice(2)
  .map((part) => (/\s/.test(part) && !part.startsWith('"') ? `"${part}"` : part))
  .join(' ');

const result = spawnSync(command, {
  shell: true,
  stdio: 'inherit',
  env: { ...process.env, TEMP: folder, TMP: folder, TMPDIR: folder },
});
process.exit(result.status ?? 1);
