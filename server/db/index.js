import { config } from '../config.js';
import { createFirebaseRepo } from './firebaseRepo.js';
import { createMysqlClient } from './mysqlClient.js';
import { createSqliteClient } from './sqliteClient.js';
import { createSqlRepo } from './sqlRepo.js';

let repoInstance = null;

export function nowSql() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

export async function getRepo() {
  if (!repoInstance) {
    throw new Error('Database not initialized. Call initDatabase() first.');
  }
  return repoInstance;
}

export async function initDatabase({ forceSeed = false } = {}) {
  if (!repoInstance) {
    if (config.dbClient === 'firebase') {
      repoInstance = await createFirebaseRepo();
      console.log(
        `[DB] Connected to Firebase Firestore project "${config.firebase.projectId}"`
      );
    } else if (config.dbClient === 'mysql') {
      const client = await createMysqlClient();
      repoInstance = createSqlRepo(client);
      console.log(`[DB] Connected to MySQL database "${config.mysql.database}"`);
    } else {
      const client = await createSqliteClient();
      repoInstance = createSqlRepo(client);
      console.log(`[DB] Connected to SQLite database "${config.sqlitePath}"`);
    }
  }

  await repoInstance.seedIfNeeded({ forceSeed });
  return repoInstance;
}

export async function closeDatabase() {
  if (repoInstance) {
    await repoInstance.close();
    repoInstance = null;
  }
}
