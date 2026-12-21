import mysql from 'mysql2/promise';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';

export async function createMysqlClient() {
  // First ensure database exists if user has permission
  try {
    const bootstrap = await mysql.createConnection({
      host: config.mysql.host,
      port: config.mysql.port,
      user: config.mysql.user,
      password: config.mysql.password,
      multipleStatements: true,
    });
    await bootstrap.query(
      `CREATE DATABASE IF NOT EXISTS \`${config.mysql.database.replace(/`/g, '')}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await bootstrap.end();
  } catch (err) {
    // Database might already exist with restricted user privileges
    console.warn('[MySQL] Skipping CREATE DATABASE check:', err.message);
  }

  const pool = mysql.createPool({
    host: config.mysql.host,
    port: config.mysql.port,
    user: config.mysql.user,
    password: config.mysql.password,
    database: config.mysql.database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    timezone: 'Z',
  });

  return {
    dialect: 'mysql',
    async exec(sql) {
      await pool.query(sql);
    },
    async initSchema() {
      const schemaPath = path.join(config.rootDir, 'server', 'db', 'schema.sql');
      const raw = await fs.readFile(schemaPath, 'utf8');
      const statements = raw
        .split(';')
        .map((s) => s.trim())
        .filter(
          (s) =>
            s &&
            !s.toUpperCase().startsWith('CREATE DATABASE') &&
            !s.toUpperCase().startsWith('USE ')
        );
      for (const stmt of statements) {
        await pool.query(stmt);
      }
    },
    async all(sql, params = []) {
      const [rows] = await pool.execute(sql, params);
      return rows;
    },
    async get(sql, params = []) {
      const [rows] = await pool.execute(sql, params);
      return rows[0] || null;
    },
    async run(sql, params = []) {
      const [result] = await pool.execute(sql, params);
      return {
        insertId: result.insertId,
        affectedRows: result.affectedRows,
      };
    },
    async close() {
      await pool.end();
    },
  };
}
