import bcrypt from 'bcryptjs';
import { config } from '../config.js';
import { DEFAULT_EVENTS, DEFAULT_SCHEDULE, DEFAULT_SITE_CONFIG } from './seedData.js';
import { serializeEvent } from '../utils/validators.js';

function nowSql() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

function safeJsonParse(val, fallback) {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

import {
  LOT_HOLD_TTL_MS,
  LOT_NAMES,
  getCanonicalLotName,
  normalizeLotKey,
} from '../utils/lots.js';

const memoryLotLocks = new Map();

export function createSqlRepo(db) {
  return {
    dialect: db.dialect,

    async ping() {
      await db.get('SELECT 1 AS ok');
      return true;
    },

    async seedIfNeeded({ forceSeed = false } = {}) {
      await db.initSchema();
      const now = nowSql();

      const existingAdmin = await db.get('SELECT id FROM admins WHERE username = ?', [
        config.adminUsername,
      ]);
      if (!existingAdmin && config.adminPassword) {
        const hash = await bcrypt.hash(config.adminPassword, 12);
        await db.run(
          'INSERT INTO admins (username, password_hash, display_name) VALUES (?, ?, ?)',
          [config.adminUsername, hash, "TECHSYS'27 Admin"]
        );
      }

      const existingSettings = await db.get(
        'SELECT setting_key FROM site_settings WHERE setting_key = ?',
        ['site_config']
      );
      if (!existingSettings || forceSeed) {
        const serialized = JSON.stringify(DEFAULT_SITE_CONFIG);
        if (!existingSettings) {
          await db.run(
            `INSERT INTO site_settings (setting_key, draft_json, published_json, has_unpublished_changes, published_at, updated_at)
             VALUES (?, ?, ?, 0, ?, ?)`,
            ['site_config', serialized, serialized, now, now]
          );
          await db.run(
            `INSERT INTO site_revisions (setting_key, snapshot_json, summary, created_by, created_at)
             VALUES (?, ?, ?, ?, ?)`,
            ['site_config', serialized, 'Initial seeded configuration', 'system', now]
          );
        } else {
          await db.run(
            `UPDATE site_settings SET draft_json = ?, published_json = ?, has_unpublished_changes = 0, published_at = ?, updated_at = ?
             WHERE setting_key = ?`,
            [serialized, serialized, now, now, 'site_config']
          );
        }
      }

      const eventCountRow = await db.get('SELECT COUNT(*) as cnt FROM events');
      if (Number(eventCountRow?.cnt || 0) === 0 || forceSeed) {
        const slugToId = {};
        for (const ev of DEFAULT_EVENTS) {
          const ex = await db.get('SELECT id FROM events WHERE slug = ?', [ev.slug]);
          if (ex) {
            slugToId[ev.slug] = ex.id;
            continue;
          }
          const res = await db.run(
            `INSERT INTO events (
              slug, title, category, description, rules_json, topics_json,
              participants, duration, timing, venue, registration_info,
              submission_deadline, submission_email, banner_url,
              icon_key, accent_color, sort_order, is_published, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              ev.slug, ev.title, ev.category, ev.description,
              JSON.stringify(ev.rules), JSON.stringify(ev.topics || []),
              ev.participants, ev.duration, ev.timing, ev.venue,
              ev.registration_info, ev.submission_deadline, ev.submission_email,
              ev.banner_url, ev.icon_key, ev.accent_color, ev.sort_order,
              ev.is_published, now, now,
            ]
          );
          slugToId[ev.slug] = res.insertId;
        }
        const schedCountRow = await db.get('SELECT COUNT(*) as cnt FROM schedule_items');
        if (Number(schedCountRow?.cnt || 0) === 0) {
          for (const item of DEFAULT_SCHEDULE) {
            await db.run(
              `INSERT INTO schedule_items (title, time_label, venue, session_type, event_id, sort_order, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                item.title, item.time_label, item.venue, item.session_type,
                item.event_slug ? slugToId[item.event_slug] || null : null,
                item.sort_order, now, now,
              ]
            );
          }
        }
      }
    },

    async findAdminByUsername(username) {
      return db.get(
        'SELECT id, username, password_hash, display_name FROM admins WHERE username = ?',
        [username]
      );
    },

    async purgeExpiredSessions(nowStr) {
      await db.run('DELETE FROM sessions WHERE expires_at <= ?', [nowStr]);
    },

    async createSession({ id, admin_id, expires_at }) {
      await db.run(
        'INSERT INTO sessions (id, admin_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
        [id, admin_id, expires_at, nowSql()]
      );
    },

    async getActiveSession(hashedToken, nowStr) {
      return db.get(
        `SELECT s.id, s.admin_id, s.expires_at, a.username, a.display_name
         FROM sessions s INNER JOIN admins a ON a.id = s.admin_id
         WHERE s.id = ? AND s.expires_at > ?`,
        [hashedToken, nowStr]
      );
    },

    async deleteSession(hashedToken) {
      await db.run('DELETE FROM sessions WHERE id = ?', [hashedToken]);
    },

    async listEvents({ onlyPublished = false } = {}) {
      const sql = onlyPublished
        ? 'SELECT * FROM events WHERE is_published = 1 ORDER BY sort_order ASC, id ASC'
        : 'SELECT * FROM events ORDER BY sort_order ASC, id ASC';
      const rows = await db.all(sql);
      return rows.map(serializeEvent);
    },

    async findEventById(id) {
      const row = await db.get('SELECT * FROM events WHERE id = ?', [id]);
      return serializeEvent(row);
    },

    async findEventBySlug(slug) {
      const row = await db.get('SELECT * FROM events WHERE slug = ?', [slug]);
      return serializeEvent(row);
    },

    async createEvent(data) {
      const maxOrderRow = await db.get('SELECT MAX(sort_order) as max_ord FROM events');
      const sortOrder = data.sort_order || Number(maxOrderRow?.max_ord || 0) + 1;
      const now = nowSql();
      const res = await db.run(
        `INSERT INTO events (
          slug, title, category, description, rules_json, topics_json,
          participants, duration, timing, venue, registration_info,
          submission_deadline, submission_email, banner_url,
          icon_key, accent_color, sort_order, is_published, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          data.slug, data.title, data.category, data.description,
          JSON.stringify(data.rules || []), JSON.stringify(data.topics || []),
          data.participants, data.duration, data.timing, data.venue,
          data.registration_info || '', data.submission_deadline || null,
          data.submission_email || null, data.banner_url || null,
          data.icon_key || 'cpu', data.accent_color || '#00D9FF',
          sortOrder, data.is_published ? 1 : 0, now, now,
        ]
      );
      return this.findEventById(res.insertId);
    },

    async updateEvent(id, data) {
      const existing = await this.findEventById(id);
      if (!existing) return null;
      await db.run(
        `UPDATE events SET
          slug = ?, title = ?, category = ?, description = ?, rules_json = ?, topics_json = ?,
          participants = ?, duration = ?, timing = ?, venue = ?, registration_info = ?,
          submission_deadline = ?, submission_email = ?, banner_url = ?,
          icon_key = ?, accent_color = ?, sort_order = ?, is_published = ?, updated_at = ?
         WHERE id = ?`,
        [
          data.slug, data.title, data.category, data.description,
          JSON.stringify(data.rules || []), JSON.stringify(data.topics || []),
          data.participants, data.duration, data.timing, data.venue,
          data.registration_info || '', data.submission_deadline || null,
          data.submission_email || null, data.banner_url || null,
          data.icon_key || 'cpu', data.accent_color || '#00D9FF',
          data.sort_order ?? existing.sort_order, data.is_published ? 1 : 0,
          nowSql(), id,
        ]
      );
      return this.findEventById(id);
    },

    async toggleEventPublish(id, explicitState) {
      const existing = await this.findEventById(id);
      if (!existing) return null;
      const nextState = typeof explicitState === 'boolean' ? explicitState : !existing.is_published;
      await db.run('UPDATE events SET is_published = ?, updated_at = ? WHERE id = ?', [
        nextState ? 1 : 0, nowSql(), id,
      ]);
      return this.findEventById(id);
    },

    async reorderEvents(ids) {
      const now = nowSql();
      for (let i = 0; i < ids.length; i++) {
        await db.run('UPDATE events SET sort_order = ?, updated_at = ? WHERE id = ?', [
          i + 1, now, ids[i],
        ]);
      }
      return this.listEvents();
    },

    async deleteEvent(id) {
      const res = await db.run('DELETE FROM events WHERE id = ?', [id]);
      return res.affectedRows > 0;
    },

    async listSchedule({ withEventMeta = false } = {}) {
      const sql = withEventMeta
        ? `SELECT s.id, s.title, s.time_label, s.venue, s.session_type, s.event_id, s.sort_order,
                  e.slug AS event_slug, e.is_published AS event_published
           FROM schedule_items s LEFT JOIN events e ON e.id = s.event_id
           ORDER BY s.sort_order ASC, s.id ASC`
        : 'SELECT id, title, time_label, venue, session_type, event_id, sort_order FROM schedule_items ORDER BY sort_order ASC, id ASC';
      const rows = await db.all(sql);
      return rows.map((r) => ({
        id: Number(r.id),
        title: r.title,
        time_label: r.time_label,
        venue: r.venue,
        session_type: r.session_type,
        event_id: r.event_id ? Number(r.event_id) : null,
        event_slug: r.event_slug || null,
        event_published: Boolean(r.event_published),
        sort_order: Number(r.sort_order || 0),
      }));
    },

    async createScheduleItem(data) {
      const maxRow = await db.get('SELECT MAX(sort_order) as max_ord FROM schedule_items');
      const sortOrder = data.sort_order || Number(maxRow?.max_ord || 0) + 1;
      const now = nowSql();
      const res = await db.run(
        `INSERT INTO schedule_items (title, time_label, venue, session_type, event_id, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [data.title, data.time_label, data.venue, data.session_type, data.event_id || null, sortOrder, now, now]
      );
      const row = await db.get('SELECT * FROM schedule_items WHERE id = ?', [res.insertId]);
      return {
        id: Number(row.id),
        title: row.title,
        time_label: row.time_label,
        venue: row.venue,
        session_type: row.session_type,
        event_id: row.event_id ? Number(row.event_id) : null,
        sort_order: Number(row.sort_order || 0),
      };
    },

    async updateScheduleItem(id, data) {
      const existing = await db.get('SELECT * FROM schedule_items WHERE id = ?', [id]);
      if (!existing) return null;
      await db.run(
        `UPDATE schedule_items SET title = ?, time_label = ?, venue = ?, session_type = ?, event_id = ?, sort_order = ?, updated_at = ?
         WHERE id = ?`,
        [data.title, data.time_label, data.venue, data.session_type, data.event_id || null, data.sort_order ?? existing.sort_order, nowSql(), id]
      );
      const row = await db.get('SELECT * FROM schedule_items WHERE id = ?', [id]);
      return {
        id: Number(row.id),
        title: row.title,
        time_label: row.time_label,
        venue: row.venue,
        session_type: row.session_type,
        event_id: row.event_id ? Number(row.event_id) : null,
        sort_order: Number(row.sort_order || 0),
      };
    },

    async reorderSchedule(ids) {
      const now = nowSql();
      for (let i = 0; i < ids.length; i++) {
        await db.run('UPDATE schedule_items SET sort_order = ?, updated_at = ? WHERE id = ?', [
          i + 1, now, ids[i],
        ]);
      }
      return this.listSchedule();
    },

    async deleteScheduleItem(id) {
      const res = await db.run('DELETE FROM schedule_items WHERE id = ?', [id]);
      return res.affectedRows > 0;
    },

    async getSettings() {
      const row = await db.get(
        'SELECT draft_json, published_json, has_unpublished_changes, published_at, updated_at FROM site_settings WHERE setting_key = ?',
        ['site_config']
      );
      return {
        draftConfig: row ? safeJsonParse(row.draft_json, DEFAULT_SITE_CONFIG) : DEFAULT_SITE_CONFIG,
        publishedConfig: row ? safeJsonParse(row.published_json, DEFAULT_SITE_CONFIG) : DEFAULT_SITE_CONFIG,
        hasUnpublishedChanges: Boolean(row?.has_unpublished_changes),
        publishedAt: row?.published_at || null,
        updatedAt: row?.updated_at || null,
      };
    },

    async saveDraft(nextConfig) {
      const serialized = JSON.stringify(nextConfig);
      const now = nowSql();
      const ex = await db.get('SELECT setting_key FROM site_settings WHERE setting_key = ?', ['site_config']);
      if (!ex) {
        await db.run(
          `INSERT INTO site_settings (setting_key, draft_json, published_json, has_unpublished_changes, updated_at)
           VALUES (?, ?, ?, 1, ?)`,
          ['site_config', serialized, serialized, now]
        );
      } else {
        await db.run(
          'UPDATE site_settings SET draft_json = ?, has_unpublished_changes = 1, updated_at = ? WHERE setting_key = ?',
          [serialized, now, 'site_config']
        );
      }
      return { draftConfig: nextConfig, hasUnpublishedChanges: true, updatedAt: now };
    },

    async publishConfig({ configObj, summary, createdBy }) {
      const target = configObj || (await this.getSettings()).draftConfig;
      const serialized = JSON.stringify(target);
      const now = nowSql();
      await db.run(
        `UPDATE site_settings SET draft_json = ?, published_json = ?, has_unpublished_changes = 0, published_at = ?, updated_at = ?
         WHERE setting_key = ?`,
        [serialized, serialized, now, now, 'site_config']
      );
      await db.run(
        `INSERT INTO site_revisions (setting_key, snapshot_json, summary, created_by, created_at)
         VALUES (?, ?, ?, ?, ?)`,
        ['site_config', serialized, summary, createdBy, now]
      );
      return {
        draftConfig: target,
        publishedConfig: target,
        hasUnpublishedChanges: false,
        publishedAt: now,
      };
    },

    async discardDraft() {
      const current = await this.getSettings();
      const serialized = JSON.stringify(current.publishedConfig);
      await db.run(
        'UPDATE site_settings SET draft_json = ?, has_unpublished_changes = 0, updated_at = ? WHERE setting_key = ?',
        [serialized, nowSql(), 'site_config']
      );
      return { draftConfig: current.publishedConfig, hasUnpublishedChanges: false };
    },

    async listRevisions(limitCount = 30) {
      const rows = await db.all(
        'SELECT id, summary, created_by, created_at FROM site_revisions ORDER BY id DESC'
      );
      return rows.slice(0, limitCount);
    },

    async restoreRevision(revId, createdBy) {
      const rev = await db.get('SELECT id, snapshot_json, summary FROM site_revisions WHERE id = ?', [revId]);
      if (!rev) return null;
      const snapshot = safeJsonParse(rev.snapshot_json, null);
      if (!snapshot) return null;
      return this.publishConfig({
        configObj: snapshot,
        summary: `Restored revision #${rev.id} (${rev.summary})`,
        createdBy,
      });
    },

    async listMedia() {
      return db.all('SELECT * FROM media_assets ORDER BY id DESC');
    },

    async createMediaAsset(data) {
      const res = await db.run(
        `INSERT INTO media_assets (filename, original_name, url, mime_type, size_bytes, label, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [data.filename, data.original_name, data.url, data.mime_type, data.size_bytes, data.label, nowSql()]
      );
      return db.get('SELECT * FROM media_assets WHERE id = ?', [res.insertId]);
    },

    async deleteMediaAsset(id) {
      const asset = await db.get('SELECT * FROM media_assets WHERE id = ?', [id]);
      if (!asset) return null;
      await db.run('DELETE FROM media_assets WHERE id = ?', [id]);
      return asset;
    },

    async getLotStatuses(sessionId = '') {
      const sid = String(sessionId || '').trim();
      const now = Date.now();
      const rows = await db.all('SELECT pass_code FROM registrations');
      const takenSet = new Set();
      for (const r of rows) {
        const lk = normalizeLotKey(r.pass_code);
        if (lk && getCanonicalLotName(lk)) takenSet.add(lk);
      }
      const lots = [];
      for (const name of LOT_NAMES) {
        const key = normalizeLotKey(name);
        if (takenSet.has(key)) continue;
        const lock = memoryLotLocks.get(key);
        const active = lock && lock.expires_at > now;
        let status = 'available';
        if (active) status = lock.session_id === sid && sid ? 'selected_by_me' : 'unavailable';
        lots.push({ name, status });
      }
      return lots;
    },

    async holdLot(lotName, sessionId) {
      const canonical = getCanonicalLotName(lotName);
      if (!canonical) {
        const err = new Error('Invalid lot name selected.');
        err.status = 400;
        throw err;
      }
      const sid = String(sessionId || '').trim();
      const now = Date.now();
      const key = normalizeLotKey(canonical);
      const rows = await db.all('SELECT pass_code FROM registrations');
      for (const r of rows) {
        if (normalizeLotKey(r.pass_code) === key) {
          const err = new Error(`"${canonical}" has already been registered by another team.`);
          err.status = 409;
          throw err;
        }
      }
      const existing = memoryLotLocks.get(key);
      if (existing && existing.expires_at > now && existing.session_id !== sid) {
        const err = new Error(`"${canonical}" is currently unavailable.`);
        err.status = 409;
        throw err;
      }
      for (const [k, v] of memoryLotLocks.entries()) {
        if (v.session_id === sid && k !== key) memoryLotLocks.delete(k);
      }
      memoryLotLocks.set(key, { lot_name: canonical, session_id: sid, expires_at: now + LOT_HOLD_TTL_MS });
      return this.getLotStatuses(sid);
    },

    async releaseLot(sessionId, lotName = '') {
      const sid = String(sessionId || '').trim();
      const onlyKey = lotName ? normalizeLotKey(lotName) : '';
      for (const [k, v] of memoryLotLocks.entries()) {
        if (v.session_id === sid && (!onlyKey || k === onlyKey)) memoryLotLocks.delete(k);
      }
    },

    async createRegistration(data) {
      const canonicalLot = data.lot_name ? getCanonicalLotName(data.lot_name) : null;
      const now = nowSql();
      const tempCode = canonicalLot || `TS27-TMP-${Date.now()}`;
      if (canonicalLot) memoryLotLocks.delete(normalizeLotKey(canonicalLot));
      const res = await db.run(
        `INSERT INTO registrations (
          pass_code, full_name, college, department, year_of_study, email, phone,
          events_json, team_members, transaction_id, payment_proof_base64,
          amount_label, status, admin_note, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', '', ?, ?)`,
        [
          tempCode,
          data.full_name,
          data.college,
          data.department,
          data.year_of_study,
          data.email,
          data.phone,
          JSON.stringify(data.events_selected || []),
          data.team_members || '',
          data.transaction_id,
          data.payment_proof_base64,
          data.amount_label || '₹250',
          now,
          now,
        ]
      );
      const id = Number(res.insertId);
      const pass_code = canonicalLot || `TS27-${String(id).padStart(4, '0')}`;
      await db.run('UPDATE registrations SET pass_code = ? WHERE id = ?', [pass_code, id]);
      return {
        id,
        pass_code,
        ...data,
        status: 'pending',
        admin_note: '',
        created_at: now,
        updated_at: now,
      };
    },

    async listRegistrations() {
      const rows = await db.all('SELECT * FROM registrations ORDER BY id DESC');
      return rows.map((r) => ({
        ...r,
        id: Number(r.id),
        events_selected: safeJsonParse(r.events_json, []),
      }));
    },

    async updateRegistrationStatus(id, { status, admin_note }) {
      const ex = await db.get('SELECT * FROM registrations WHERE id = ?', [id]);
      if (!ex) return null;
      const now = nowSql();
      await db.run(
        'UPDATE registrations SET status = ?, admin_note = ?, updated_at = ? WHERE id = ?',
        [status, admin_note ?? ex.admin_note ?? '', now, id]
      );
      return {
        ...ex,
        id: Number(ex.id),
        events_selected: safeJsonParse(ex.events_json, []),
        status,
        admin_note: admin_note ?? ex.admin_note ?? '',
        updated_at: now,
      };
    },

    async deleteRegistration(id) {
      const res = await db.run('DELETE FROM registrations WHERE id = ?', [id]);
      return res.affectedRows > 0;
    },

    async close() {
      await db.close();
    },
  };
}
