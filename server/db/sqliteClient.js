import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';

export async function createSqliteClient() {
  fs.mkdirSync(path.dirname(config.sqlitePath), { recursive: true });
  const db = new DatabaseSync(config.sqlitePath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  return {
    dialect: 'sqlite',
    async exec(sql) {
      db.exec(sql);
    },
    async initSchema() {
      db.exec(`
        CREATE TABLE IF NOT EXISTS admins (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          username TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          display_name TEXT NOT NULL DEFAULT 'Administrator',
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS sessions (
          id TEXT PRIMARY KEY,
          admin_id INTEGER NOT NULL,
          expires_at TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

        CREATE TABLE IF NOT EXISTS events (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          slug TEXT NOT NULL UNIQUE,
          title TEXT NOT NULL,
          category TEXT NOT NULL,
          description TEXT NOT NULL,
          rules_json TEXT NOT NULL,
          topics_json TEXT,
          participants TEXT NOT NULL,
          duration TEXT NOT NULL,
          timing TEXT NOT NULL,
          venue TEXT NOT NULL,
          registration_info TEXT NOT NULL DEFAULT '',
          submission_deadline TEXT,
          submission_email TEXT,
          banner_url TEXT,
          icon_key TEXT NOT NULL DEFAULT 'cpu',
          accent_color TEXT NOT NULL DEFAULT '#00D9FF',
          sort_order INTEGER NOT NULL DEFAULT 0,
          is_published INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_events_order ON events(sort_order);
        CREATE INDEX IF NOT EXISTS idx_events_published ON events(is_published);

        CREATE TABLE IF NOT EXISTS schedule_items (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          title TEXT NOT NULL,
          time_label TEXT NOT NULL,
          venue TEXT NOT NULL,
          session_type TEXT NOT NULL DEFAULT 'event',
          event_id INTEGER,
          sort_order INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now')),
          FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE SET NULL
        );
        CREATE INDEX IF NOT EXISTS idx_schedule_order ON schedule_items(sort_order);

        CREATE TABLE IF NOT EXISTS site_settings (
          setting_key TEXT PRIMARY KEY,
          draft_json TEXT NOT NULL,
          published_json TEXT NOT NULL,
          has_unpublished_changes INTEGER NOT NULL DEFAULT 0,
          published_at TEXT,
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS site_revisions (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          setting_key TEXT NOT NULL DEFAULT 'site_config',
          snapshot_json TEXT NOT NULL,
          summary TEXT NOT NULL DEFAULT 'Published update',
          created_by TEXT NOT NULL DEFAULT 'admin',
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        CREATE INDEX IF NOT EXISTS idx_revisions_key ON site_revisions(setting_key, created_at);

        CREATE TABLE IF NOT EXISTS media_assets (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          filename TEXT NOT NULL,
          original_name TEXT NOT NULL,
          url TEXT NOT NULL,
          mime_type TEXT NOT NULL,
          size_bytes INTEGER NOT NULL,
          label TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS registrations (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          pass_code TEXT NOT NULL UNIQUE,
          full_name TEXT NOT NULL,
          college TEXT NOT NULL,
          department TEXT NOT NULL,
          year_of_study TEXT NOT NULL,
          email TEXT NOT NULL,
          phone TEXT NOT NULL,
          events_json TEXT NOT NULL,
          team_members TEXT NOT NULL DEFAULT '',
          transaction_id TEXT NOT NULL,
          payment_proof_base64 TEXT NOT NULL,
          amount_label TEXT NOT NULL DEFAULT '₹250',
          status TEXT NOT NULL DEFAULT 'pending',
          admin_note TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
      `);
    },
    async all(sql, params = []) {
      const stmt = db.prepare(sql);
      return stmt.all(...params).map((row) => ({ ...row }));
    },
    async get(sql, params = []) {
      const stmt = db.prepare(sql);
      const row = stmt.get(...params);
      return row ? { ...row } : null;
    },
    async run(sql, params = []) {
      const stmt = db.prepare(sql);
      const result = stmt.run(...params);
      return {
        insertId: Number(result.lastInsertRowid || 0),
        affectedRows: Number(result.changes || 0),
      };
    },
    async close() {
      db.close();
    },
  };
}
