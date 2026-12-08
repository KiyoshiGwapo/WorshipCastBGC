import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { initializeDatabase, type DatabaseContext } from '../../electron/database';

export interface TestDatabase {
  database: DatabaseContext;
  directory: string;
  databasePath: string;
  dispose: () => void;
}

/**
 * A real SQLite database in a temporary folder, migrated exactly like the app.
 *
 * Tests use a file (not `:memory:`) so backup/restore and WAL behaviour are exercised
 * the same way they are in production.
 */
export function createTestDatabase(): TestDatabase {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'worshipcast-test-'));
  const databasePath = path.join(directory, 'worshipcast.db');
  const database = initializeDatabase({ filePath: databasePath });

  return {
    database,
    directory,
    databasePath,
    dispose: () => {
      database.close();
      fs.rmSync(directory, { recursive: true, force: true });
    },
  };
}
