import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import bcrypt from 'bcryptjs';
import { config } from '../config.js';
import { DEFAULT_EVENTS, DEFAULT_SCHEDULE, DEFAULT_SITE_CONFIG } from './seedData.js';
import {
  LOT_HOLD_TTL_MS,
  LOT_NAMES,
  getCanonicalLotName,
  normalizeLotKey,
} from '../utils/lots.js';

function nowSql() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

function serializeEventDoc(data) {
  return {
    id: Number(data.id),
    slug: data.slug,
    title: data.title,
    category: data.category,
    description: data.description,
    rules: Array.isArray(data.rules) ? data.rules : [],
    topics: Array.isArray(data.topics) ? data.topics : [],
    participants: data.participants,
    duration: data.duration,
    timing: data.timing,
    venue: data.venue,
    registration_info: data.registration_info || '',
    submission_deadline: data.submission_deadline || null,
    submission_email: data.submission_email || null,
    banner_url: data.banner_url || null,
    icon_key: data.icon_key || 'cpu',
    accent_color: data.accent_color || '#00D9FF',
    sort_order: Number(data.sort_order || 0),
    is_published: Boolean(data.is_published),
    created_at: data.created_at || nowSql(),
    updated_at: data.updated_at || nowSql(),
  };
}

export async function createFirebaseRepo() {
  const app = getApps().length > 0 ? getApp() : initializeApp(config.firebase);
  const fs = getFirestore(app);

  async function nextId(counterName) {
    const counterRef = doc(fs, '_meta', 'counters');
    return runTransaction(fs, async (tx) => {
      const snap = await tx.get(counterRef);
      const current = snap.exists() ? Number(snap.data()?.[counterName] || 0) : 0;
      const next = current + 1;
      tx.set(counterRef, { [counterName]: next }, { merge: true });
      return next;
    });
  }

  async function setCounterAtLeast(counterName, minValue) {
    const counterRef = doc(fs, '_meta', 'counters');
    await runTransaction(fs, async (tx) => {
      const snap = await tx.get(counterRef);
      const current = snap.exists() ? Number(snap.data()?.[counterName] || 0) : 0;
      if (minValue > current) {
        tx.set(counterRef, { [counterName]: minValue }, { merge: true });
      }
    });
  }

  const repo = {
    dialect: 'firebase',
    projectId: config.firebase.projectId,

    async ping() {
      const ref = doc(fs, 'site_settings', 'site_config');
      await getDoc(ref);
      return true;
    },

    async seedIfNeeded({ forceSeed = false } = {}) {
      const now = nowSql();

      // 1. Seed initial super admin account
      const adminRef = doc(fs, 'admins', config.adminUsername);
      const adminSnap = await getDoc(adminRef);
      if (!adminSnap.exists() && config.adminPassword) {
        const hash = await bcrypt.hash(config.adminPassword, 12);
        const adminId = await nextId('admins');
        await setDoc(adminRef, {
          id: adminId,
          username: config.adminUsername,
          password_hash: hash,
          display_name: "TECHSYS'27 Admin",
          role: 'super_admin',
          assigned_event_slug: null,
          created_at: now,
          updated_at: now,
        });
        console.log(`[Firebase] Seeded initial admin user "${config.adminUsername}"`);
      } else if (adminSnap.exists() && !adminSnap.data()?.role) {
        await updateDoc(adminRef, { role: 'super_admin', assigned_event_slug: null });
      }

      // 2. Seed site settings
      const settingsRef = doc(fs, 'site_settings', 'site_config');
      const settingsSnap = await getDoc(settingsRef);
      if (!settingsSnap.exists() || forceSeed) {
        await setDoc(settingsRef, {
          setting_key: 'site_config',
          draft_config: DEFAULT_SITE_CONFIG,
          published_config: DEFAULT_SITE_CONFIG,
          has_unpublished_changes: false,
          published_at: now,
          updated_at: now,
        });
        if (!settingsSnap.exists()) {
          const revId = await nextId('site_revisions');
          await setDoc(doc(fs, 'site_revisions', String(revId)), {
            id: revId,
            setting_key: 'site_config',
            snapshot_config: DEFAULT_SITE_CONFIG,
            summary: 'Initial seeded configuration',
            created_by: 'system',
            created_at: now,
          });
        }
        console.log('[Firebase] Seeded site_config and initial revision');
      }

      // 3. Seed events
      const eventsSnap = await getDocs(collection(fs, 'events'));
      if (eventsSnap.empty || forceSeed) {
        const existingBySlug = new Map();
        eventsSnap.forEach((d) => {
          const data = d.data();
          existingBySlug.set(data.slug, data);
        });

        const slugToId = {};
        let maxEvId = 0;
        for (const ev of DEFAULT_EVENTS) {
          if (existingBySlug.has(ev.slug)) {
            const ex = existingBySlug.get(ev.slug);
            slugToId[ev.slug] = Number(ex.id);
            maxEvId = Math.max(maxEvId, Number(ex.id));
            continue;
          }
          const id = await nextId('events');
          maxEvId = Math.max(maxEvId, id);
          const docData = {
            id,
            slug: ev.slug,
            title: ev.title,
            category: ev.category,
            description: ev.description,
            rules: ev.rules,
            topics: ev.topics || [],
            participants: ev.participants,
            duration: ev.duration,
            timing: ev.timing,
            venue: ev.venue,
            registration_info: ev.registration_info || '',
            submission_deadline: ev.submission_deadline || null,
            submission_email: ev.submission_email || null,
            banner_url: ev.banner_url || null,
            icon_key: ev.icon_key || 'cpu',
            accent_color: ev.accent_color || '#00D9FF',
            sort_order: ev.sort_order,
            is_published: Boolean(ev.is_published),
            created_at: now,
            updated_at: now,
          };
          await setDoc(doc(fs, 'events', String(id)), docData);
          slugToId[ev.slug] = id;
        }
        await setCounterAtLeast('events', maxEvId);
        console.log(`[Firebase] Seeded ${DEFAULT_EVENTS.length} events`);

        // 4. Seed schedule items if empty
        const schedSnap = await getDocs(collection(fs, 'schedule_items'));
        if (schedSnap.empty) {
          let maxScId = 0;
          for (const item of DEFAULT_SCHEDULE) {
            const id = await nextId('schedule_items');
            maxScId = Math.max(maxScId, id);
            await setDoc(doc(fs, 'schedule_items', String(id)), {
              id,
              title: item.title,
              time_label: item.time_label,
              venue: item.venue,
              session_type: item.session_type,
              event_id: item.event_slug ? slugToId[item.event_slug] || null : null,
              sort_order: item.sort_order,
              created_at: now,
              updated_at: now,
            });
          }
          await setCounterAtLeast('schedule_items', maxScId);
          console.log(`[Firebase] Seeded ${DEFAULT_SCHEDULE.length} schedule sessions`);
        }
      }
    },

    // ── ADMINS / ROLE USERS ──
    async findAdminByUsername(username) {
      const snap = await getDoc(doc(fs, 'admins', username));
      if (!snap.exists()) return null;
      const d = snap.data();
      return {
        ...d,
        role: d.role || 'super_admin',
        assigned_event_slug: d.assigned_event_slug || null,
      };
    },

    async upsertRoleUser({ username, password_hash, display_name, role, assigned_event_slug }) {
      const ref = doc(fs, 'admins', username);
      const snap = await getDoc(ref);
      const now = nowSql();
      if (snap.exists()) {
        await updateDoc(ref, {
          password_hash,
          display_name,
          role,
          assigned_event_slug: assigned_event_slug || null,
          updated_at: now,
        });
        return { ...snap.data(), password_hash, display_name, role, assigned_event_slug };
      }
      const id = await nextId('admins');
      const data = {
        id,
        username,
        password_hash,
        display_name,
        role,
        assigned_event_slug: assigned_event_slug || null,
        created_at: now,
        updated_at: now,
      };
      await setDoc(ref, data);
      return data;
    },

    async listUsers() {
      const snap = await getDocs(collection(fs, 'admins'));
      const list = [];
      snap.forEach((d) => {
        const r = d.data();
        list.push({
          id: Number(r.id),
          username: r.username,
          display_name: r.display_name,
          role: r.role || 'super_admin',
          assigned_event_slug: r.assigned_event_slug || null,
        });
      });
      list.sort((a, b) => a.id - b.id);
      return list;
    },

    // ── SESSIONS ──
    async purgeExpiredSessions(nowStr) {
      const snap = await getDocs(collection(fs, 'sessions'));
      const deletions = [];
      snap.forEach((d) => {
        if ((d.data()?.expires_at || '') <= nowStr) {
          deletions.push(deleteDoc(d.ref));
        }
      });
      await Promise.all(deletions);
    },

    async createSession({
      id,
      admin_id,
      username,
      display_name,
      role,
      assigned_event_slug,
      expires_at,
    }) {
      await setDoc(doc(fs, 'sessions', id), {
        id,
        admin_id: Number(admin_id),
        username,
        display_name,
        role: role || 'super_admin',
        assigned_event_slug: assigned_event_slug || null,
        expires_at,
        created_at: nowSql(),
      });
    },

    async getActiveSession(hashedToken, nowStr) {
      const snap = await getDoc(doc(fs, 'sessions', hashedToken));
      if (!snap.exists()) return null;
      const data = snap.data();
      if ((data.expires_at || '') <= nowStr) {
        await deleteDoc(snap.ref).catch(() => {});
        return null;
      }
      return data;
    },

    async deleteSession(hashedToken) {
      await deleteDoc(doc(fs, 'sessions', hashedToken)).catch(() => {});
    },

    // ── EVENTS ──
    async listEvents({ onlyPublished = false } = {}) {
      const snap = await getDocs(collection(fs, 'events'));
      let list = [];
      snap.forEach((d) => list.push(serializeEventDoc(d.data())));
      if (onlyPublished) list = list.filter((e) => e.is_published);
      list.sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
      return list;
    },

    async findEventById(id) {
      const snap = await getDoc(doc(fs, 'events', String(id)));
      return snap.exists() ? serializeEventDoc(snap.data()) : null;
    },

    async findEventBySlug(slug) {
      const q = query(collection(fs, 'events'), where('slug', '==', slug));
      const snap = await getDocs(q);
      if (snap.empty) return null;
      return serializeEventDoc(snap.docs[0].data());
    },

    async createEvent(data) {
      const all = await this.listEvents();
      const maxOrder = all.reduce((m, e) => Math.max(m, e.sort_order || 0), 0);
      const id = await nextId('events');
      const now = nowSql();
      const docData = {
        id,
        slug: data.slug,
        title: data.title,
        category: data.category,
        description: data.description,
        rules: data.rules || [],
        topics: data.topics || [],
        participants: data.participants,
        duration: data.duration,
        timing: data.timing,
        venue: data.venue,
        registration_info: data.registration_info || '',
        submission_deadline: data.submission_deadline || null,
        submission_email: data.submission_email || null,
        banner_url: data.banner_url || null,
        icon_key: data.icon_key || 'cpu',
        accent_color: data.accent_color || '#00D9FF',
        sort_order: data.sort_order || maxOrder + 1,
        is_published: Boolean(data.is_published),
        created_at: now,
        updated_at: now,
      };
      await setDoc(doc(fs, 'events', String(id)), docData);
      return serializeEventDoc(docData);
    },

    async updateEvent(id, data) {
      const ref = doc(fs, 'events', String(id));
      const snap = await getDoc(ref);
      if (!snap.exists()) return null;
      const existing = snap.data();
      const updated = {
        ...existing,
        ...data,
        id: Number(id),
        is_published: Boolean(data.is_published),
        updated_at: nowSql(),
      };
      await setDoc(ref, updated);
      return serializeEventDoc(updated);
    },

    async toggleEventPublish(id, explicitState) {
      const ref = doc(fs, 'events', String(id));
      const snap = await getDoc(ref);
      if (!snap.exists()) return null;
      const existing = snap.data();
      const nextState =
        typeof explicitState === 'boolean' ? explicitState : !existing.is_published;
      await updateDoc(ref, { is_published: nextState, updated_at: nowSql() });
      return serializeEventDoc({ ...existing, is_published: nextState, updated_at: nowSql() });
    },

    async reorderEvents(ids) {
      const now = nowSql();
      await Promise.all(
        ids.map((id, idx) =>
          updateDoc(doc(fs, 'events', String(id)), {
            sort_order: idx + 1,
            updated_at: now,
          }).catch(() => {})
        )
      );
      return this.listEvents();
    },

    async deleteEvent(id) {
      const ref = doc(fs, 'events', String(id));
      const snap = await getDoc(ref);
      if (!snap.exists()) return false;
      await deleteDoc(ref);
      // Unlink any schedule items pointing to this event
      const schedSnap = await getDocs(
        query(collection(fs, 'schedule_items'), where('event_id', '==', Number(id)))
      );
      await Promise.all(
        schedSnap.docs.map((d) => updateDoc(d.ref, { event_id: null }))
      );
      return true;
    },

    // ── SCHEDULE ──
    async listSchedule({ withEventMeta = false } = {}) {
      const snap = await getDocs(collection(fs, 'schedule_items'));
      const list = [];
      snap.forEach((d) => {
        const r = d.data();
        list.push({
          id: Number(r.id),
          title: r.title,
          time_label: r.time_label,
          venue: r.venue,
          session_type: r.session_type,
          event_id: r.event_id ? Number(r.event_id) : null,
          sort_order: Number(r.sort_order || 0),
        });
      });
      list.sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);

      if (withEventMeta) {
        const events = await this.listEvents();
        const evMap = new Map(events.map((e) => [e.id, e]));
        return list.map((item) => {
          const ev = item.event_id ? evMap.get(item.event_id) : null;
          return {
            ...item,
            event_slug: ev ? ev.slug : null,
            event_published: ev ? ev.is_published : false,
          };
        });
      }
      return list;
    },

    async createScheduleItem(data) {
      const all = await this.listSchedule();
      const maxOrder = all.reduce((m, s) => Math.max(m, s.sort_order || 0), 0);
      const id = await nextId('schedule_items');
      const now = nowSql();
      const item = {
        id,
        title: data.title,
        time_label: data.time_label,
        venue: data.venue,
        session_type: data.session_type,
        event_id: data.event_id ? Number(data.event_id) : null,
        sort_order: data.sort_order || maxOrder + 1,
        created_at: now,
        updated_at: now,
      };
      await setDoc(doc(fs, 'schedule_items', String(id)), item);
      return item;
    },

    async updateScheduleItem(id, data) {
      const ref = doc(fs, 'schedule_items', String(id));
      const snap = await getDoc(ref);
      if (!snap.exists()) return null;
      const existing = snap.data();
      const updated = {
        ...existing,
        title: data.title,
        time_label: data.time_label,
        venue: data.venue,
        session_type: data.session_type,
        event_id: data.event_id ? Number(data.event_id) : null,
        sort_order: data.sort_order ?? existing.sort_order,
        updated_at: nowSql(),
      };
      await setDoc(ref, updated);
      return updated;
    },

    async reorderSchedule(ids) {
      const now = nowSql();
      await Promise.all(
        ids.map((id, idx) =>
          updateDoc(doc(fs, 'schedule_items', String(id)), {
            sort_order: idx + 1,
            updated_at: now,
          }).catch(() => {})
        )
      );
      return this.listSchedule();
    },

    async deleteScheduleItem(id) {
      const ref = doc(fs, 'schedule_items', String(id));
      const snap = await getDoc(ref);
      if (!snap.exists()) return false;
      await deleteDoc(ref);
      return true;
    },

    // ── SITE SETTINGS & REVISIONS ──
    async getSettings() {
      const snap = await getDoc(doc(fs, 'site_settings', 'site_config'));
      if (!snap.exists()) {
        return {
          draftConfig: DEFAULT_SITE_CONFIG,
          publishedConfig: DEFAULT_SITE_CONFIG,
          hasUnpublishedChanges: false,
          publishedAt: null,
          updatedAt: null,
        };
      }
      const d = snap.data();
      return {
        draftConfig: d.draft_config || DEFAULT_SITE_CONFIG,
        publishedConfig: d.published_config || DEFAULT_SITE_CONFIG,
        hasUnpublishedChanges: Boolean(d.has_unpublished_changes),
        publishedAt: d.published_at || null,
        updatedAt: d.updated_at || null,
      };
    },

    async saveDraft(nextConfig) {
      const ref = doc(fs, 'site_settings', 'site_config');
      const snap = await getDoc(ref);
      const now = nowSql();
      if (!snap.exists()) {
        await setDoc(ref, {
          setting_key: 'site_config',
          draft_config: nextConfig,
          published_config: nextConfig,
          has_unpublished_changes: true,
          published_at: null,
          updated_at: now,
        });
      } else {
        await updateDoc(ref, {
          draft_config: nextConfig,
          has_unpublished_changes: true,
          updated_at: now,
        });
      }
      return { draftConfig: nextConfig, hasUnpublishedChanges: true, updatedAt: now };
    },

    async publishConfig({ configObj, summary, createdBy }) {
      const ref = doc(fs, 'site_settings', 'site_config');
      let target = configObj;
      if (!target) {
        const current = await this.getSettings();
        target = current.draftConfig;
      }
      const now = nowSql();
      await setDoc(ref, {
        setting_key: 'site_config',
        draft_config: target,
        published_config: target,
        has_unpublished_changes: false,
        published_at: now,
        updated_at: now,
      });
      const revId = await nextId('site_revisions');
      await setDoc(doc(fs, 'site_revisions', String(revId)), {
        id: revId,
        setting_key: 'site_config',
        snapshot_config: target,
        summary,
        created_by: createdBy,
        created_at: now,
      });
      return {
        draftConfig: target,
        publishedConfig: target,
        hasUnpublishedChanges: false,
        publishedAt: now,
      };
    },

    async discardDraft() {
      const current = await this.getSettings();
      const now = nowSql();
      await updateDoc(doc(fs, 'site_settings', 'site_config'), {
        draft_config: current.publishedConfig,
        has_unpublished_changes: false,
        updated_at: now,
      });
      return { draftConfig: current.publishedConfig, hasUnpublishedChanges: false };
    },

    async listRevisions(limitCount = 30) {
      const snap = await getDocs(query(collection(fs, 'site_revisions'), orderBy('id', 'desc')));
      const list = [];
      snap.forEach((d) => {
        const r = d.data();
        list.push({
          id: Number(r.id),
          summary: r.summary,
          created_by: r.created_by,
          created_at: r.created_at,
        });
      });
      return list.slice(0, limitCount);
    },

    async restoreRevision(revId, createdBy) {
      const revSnap = await getDoc(doc(fs, 'site_revisions', String(revId)));
      if (!revSnap.exists()) return null;
      const rev = revSnap.data();
      const snapshot = rev.snapshot_config;
      if (!snapshot) return null;
      return this.publishConfig({
        configObj: snapshot,
        summary: `Restored revision #${rev.id} (${rev.summary})`,
        createdBy,
      });
    },

    // ── MEDIA ──
    async listMedia() {
      const snap = await getDocs(collection(fs, 'media_assets'));
      const list = [];
      snap.forEach((d) => list.push(d.data()));
      list.sort((a, b) => Number(b.id) - Number(a.id));
      return list;
    },

    async createMediaAsset(data) {
      const id = await nextId('media_assets');
      const asset = {
        id,
        filename: data.filename,
        original_name: data.original_name,
        url: data.url,
        mime_type: data.mime_type,
        size_bytes: Number(data.size_bytes),
        label: data.label || '',
        created_at: nowSql(),
      };
      await setDoc(doc(fs, 'media_assets', String(id)), asset);
      return asset;
    },

    async deleteMediaAsset(id) {
      const ref = doc(fs, 'media_assets', String(id));
      const snap = await getDoc(ref);
      if (!snap.exists()) return null;
      const data = snap.data();
      await deleteDoc(ref);
      return data;
    },

    // ── LOT NAMES (real-time hold in _meta/lot_locks + permanent claim in registrations) ──
    async getLotStatuses(sessionId = '') {
      const sid = String(sessionId || '').trim();
      const now = Date.now();
      const [regSnap, lockSnap] = await Promise.all([
        getDocs(collection(fs, 'registrations')),
        getDoc(doc(fs, '_meta', 'lot_locks')),
      ]);

      const takenSet = new Set();
      regSnap.forEach((d) => {
        const r = d.data();
        const lk = normalizeLotKey(r.lot_name || r.pass_code);
        if (lk && getCanonicalLotName(lk)) takenSet.add(lk);
      });

      const rawLocks = lockSnap.exists() ? lockSnap.data()?.locks || {} : {};
      const lots = [];
      for (const name of LOT_NAMES) {
        const key = normalizeLotKey(name);
        // Hide permanently submitted lot names completely from all other users
        if (takenSet.has(key)) continue;
        const lock = rawLocks[key];
        const active = lock && Number(lock.expires_at || 0) > now;
        let status = 'available';
        if (active) {
          status = lock.session_id === sid && sid ? 'selected_by_me' : 'unavailable';
        }
        lots.push({ name, status });
      }
      return lots;
    },

    async holdLot(lotName, sessionId) {
      const canonical = getCanonicalLotName(lotName);
      if (!canonical) {
        const err = new Error('Invalid team name selected.');
        err.status = 400;
        throw err;
      }
      const sid = String(sessionId || '').trim();
      if (!sid) {
        const err = new Error('Session ID is required to select a team name.');
        err.status = 400;
        throw err;
      }
      const targetKey = normalizeLotKey(canonical);
      const now = Date.now();

      // Check submitted registrations first (permanent claim)
      const regSnap = await getDocs(collection(fs, 'registrations'));
      const takenSet = new Set();
      regSnap.forEach((d) => {
        const r = d.data();
        const lk = normalizeLotKey(r.lot_name || r.pass_code);
        if (lk && getCanonicalLotName(lk)) takenSet.add(lk);
      });
      if (takenSet.has(targetKey)) {
        const err = new Error(`"${canonical}" has already been registered by another team. Please choose another team name.`);
        err.status = 409;
        throw err;
      }

      const locksRef = doc(fs, '_meta', 'lot_locks');
      await runTransaction(fs, async (tx) => {
        const snap = await tx.get(locksRef);
        const existing = snap.exists() ? { ...(snap.data()?.locks || {}) } : {};

        // Purge expired holds
        for (const [k, v] of Object.entries(existing)) {
          if (!v || Number(v.expires_at || 0) <= now) {
            delete existing[k];
          }
        }

        const targetLock = existing[targetKey];
        if (targetLock && targetLock.session_id !== sid) {
          const err = new Error(`"${canonical}" is currently unavailable (being selected by another user).`);
          err.status = 409;
          throw err;
        }

        // Release any other lot previously held by this same session
        for (const [k, v] of Object.entries(existing)) {
          if (v && v.session_id === sid && k !== targetKey) {
            delete existing[k];
          }
        }

        existing[targetKey] = {
          lot_name: canonical,
          session_id: sid,
          expires_at: now + LOT_HOLD_TTL_MS,
          updated_at: now,
        };

        tx.set(locksRef, { locks: existing });
      });

      return this.getLotStatuses(sid);
    },

    async releaseLot(sessionId, lotName = '') {
      const sid = String(sessionId || '').trim();
      if (!sid) return;
      const onlyKey = lotName ? normalizeLotKey(lotName) : '';
      const locksRef = doc(fs, '_meta', 'lot_locks');
      await runTransaction(fs, async (tx) => {
        const snap = await tx.get(locksRef);
        if (!snap.exists()) return;
        const existing = { ...(snap.data()?.locks || {}) };
        let changed = false;
        const now = Date.now();
        for (const [k, v] of Object.entries(existing)) {
          if (!v || Number(v.expires_at || 0) <= now) {
            delete existing[k];
            changed = true;
            continue;
          }
          if (v.session_id === sid && (!onlyKey || k === onlyKey)) {
            delete existing[k];
            changed = true;
          }
        }
        if (changed) {
          tx.set(locksRef, { locks: existing });
        }
      });
    },

    // ── REGISTRATIONS (with base64 payment proof text) ──
    async createRegistration(data) {
      const canonicalLot = data.lot_name ? getCanonicalLotName(data.lot_name) : null;
      const sid = String(data.lot_session_id || '').trim();
      const targetKey = canonicalLot ? normalizeLotKey(canonicalLot) : '';

      if (canonicalLot) {
        const regSnap = await getDocs(collection(fs, 'registrations'));
        let alreadyTaken = false;
        regSnap.forEach((d) => {
          const r = d.data();
          const lk = normalizeLotKey(r.lot_name || r.pass_code);
          if (lk === targetKey) alreadyTaken = true;
        });
        if (alreadyTaken) {
          const err = new Error(`"${canonicalLot}" has already been registered by another team. Please choose another lot.`);
          err.status = 409;
          throw err;
        }

        // Verify lock isn't held by someone else
        const locksRef = doc(fs, '_meta', 'lot_locks');
        const now = Date.now();
        await runTransaction(fs, async (tx) => {
          const snap = await tx.get(locksRef);
          const existing = snap.exists() ? { ...(snap.data()?.locks || {}) } : {};
          const lock = existing[targetKey];
          if (lock && Number(lock.expires_at || 0) > now && lock.session_id !== sid) {
            const err = new Error(`"${canonicalLot}" is currently being used by another user. Please choose another lot.`);
            err.status = 409;
            throw err;
          }
          // Claim briefly as permanent lock-out until registration write completes
          delete existing[targetKey];
          tx.set(locksRef, { locks: existing });
        });
      }

      const id = await nextId('registrations');
      const pass_code = canonicalLot || `TS27-${String(id).padStart(4, '0')}`;
      const now = nowSql();
      const record = {
        id,
        pass_code,
        lot_name: canonicalLot || '',
        full_name: data.full_name || data.staff_name || '',
        college: data.college,
        department: data.department,
        year_of_study: data.year_of_study || '',
        email: data.email,
        phone: data.phone || data.staff_phone || '',
        staff_attending: Boolean(data.staff_attending ?? Boolean(data.staff_name)),
        staff_name: data.staff_name || '',
        staff_phone: data.staff_phone || '',
        staff_food: data.staff_food || 'none',
        participants: Array.isArray(data.participants) ? data.participants : [],
        event_teams: Array.isArray(data.event_teams) ? data.event_teams : [],
        events_selected: Array.isArray(data.events_selected) ? data.events_selected : [],
        team_members: data.team_members || '',
        food_summary: data.food_summary || null,
        total_participants: Number(data.total_participants || 0),
        fee_per_participant: Number(data.fee_per_participant || 250),
        total_amount: Number(data.total_amount || 0),
        transaction_id: data.transaction_id,
        payment_proof_base64: data.payment_proof_base64,
        amount_label: data.amount_label || '₹250',
        status: 'pending',
        admin_note: '',
        created_at: now,
        updated_at: now,
      };
      await setDoc(doc(fs, 'registrations', String(id)), record);
      return record;
    },

    async listRegistrations() {
      const snap = await getDocs(collection(fs, 'registrations'));
      const list = [];
      snap.forEach((d) => {
        const r = d.data();
        list.push({
          ...r,
          id: Number(r.id),
          events_selected: Array.isArray(r.events_selected) ? r.events_selected : [],
        });
      });
      list.sort((a, b) => b.id - a.id);
      return list;
    },

    async updateRegistrationStatus(id, { status, admin_note }) {
      const ref = doc(fs, 'registrations', String(id));
      const snap = await getDoc(ref);
      if (!snap.exists()) return null;
      const updated = {
        ...snap.data(),
        status,
        admin_note: admin_note ?? snap.data().admin_note ?? '',
        updated_at: nowSql(),
      };
      await updateDoc(ref, {
        status: updated.status,
        admin_note: updated.admin_note,
        updated_at: updated.updated_at,
      });
      return {
        ...updated,
        id: Number(updated.id),
      };
    },

    async deleteRegistration(id) {
      const ref = doc(fs, 'registrations', String(id));
      const snap = await getDoc(ref);
      if (!snap.exists()) return false;
      await deleteDoc(ref);
      return true;
    },

    // ── SCORE SHEETS (base64 stored in Firestore) ──
    async createScoreSheet(data) {
      const id = await nextId('score_sheets');
      const now = nowSql();
      const record = {
        id,
        event_slug: data.event_slug,
        event_title: data.event_title,
        submitter_name: data.submitter_name,
        submitted_by_username: data.submitted_by_username,
        file_name: data.file_name,
        file_mime: data.file_mime,
        file_base64: data.file_base64,
        winner_first: data.winner_first || '',
        winner_second: data.winner_second || '',
        winner_third: data.winner_third || '',
        notes: data.notes || '',
        prize_status: 'pending',
        prize_note: '',
        created_at: now,
        updated_at: now,
      };
      await setDoc(doc(fs, 'score_sheets', String(id)), record);
      return record;
    },

    async listScoreSheets({ eventSlug = null } = {}) {
      const snap = await getDocs(collection(fs, 'score_sheets'));
      let list = [];
      snap.forEach((d) => {
        const r = d.data();
        list.push({ ...r, id: Number(r.id) });
      });
      if (eventSlug) list = list.filter((s) => s.event_slug === eventSlug);
      list.sort((a, b) => b.id - a.id);
      return list;
    },

    async updateScoreSheetPrizeStatus(id, { prize_status, prize_note }) {
      const ref = doc(fs, 'score_sheets', String(id));
      const snap = await getDoc(ref);
      if (!snap.exists()) return null;
      const now = nowSql();
      await updateDoc(ref, {
        prize_status,
        prize_note: prize_note || '',
        updated_at: now,
      });
      return { ...snap.data(), id: Number(id), prize_status, prize_note: prize_note || '', updated_at: now };
    },

    async deleteScoreSheet(id) {
      const ref = doc(fs, 'score_sheets', String(id));
      const snap = await getDoc(ref);
      if (!snap.exists()) return null;
      const data = snap.data();
      await deleteDoc(ref);
      return data;
    },

    // ── ROLE MESSAGES / NOTIFICATIONS ──
    async createMessage(data) {
      const id = await nextId('messages');
      const now = nowSql();
      const record = {
        id,
        to_roles: Array.isArray(data.to_roles) ? data.to_roles : [data.to_role || 'super_admin'],
        from_username: data.from_username,
        sender_name: data.sender_name,
        sender_role: data.sender_role,
        event_title: data.event_title || '',
        score_sheet_id: data.score_sheet_id ? Number(data.score_sheet_id) : null,
        subject: data.subject,
        body: data.body,
        read_by: [],
        created_at: now,
      };
      await setDoc(doc(fs, 'messages', String(id)), record);
      return record;
    },

    async listMessagesForRole(role, username) {
      const snap = await getDocs(collection(fs, 'messages'));
      const list = [];
      snap.forEach((d) => {
        const r = d.data();
        const toRoles = Array.isArray(r.to_roles) ? r.to_roles : [];
        const visible =
          role === 'super_admin' ||
          toRoles.includes('all') ||
          toRoles.includes(role) ||
          r.from_username === username;
        if (visible) {
          list.push({
            ...r,
            id: Number(r.id),
            is_read: Array.isArray(r.read_by) ? r.read_by.includes(username) : false,
          });
        }
      });
      list.sort((a, b) => b.id - a.id);
      return list;
    },

    async markMessageRead(id, username) {
      const ref = doc(fs, 'messages', String(id));
      const snap = await getDoc(ref);
      if (!snap.exists()) return false;
      const existing = Array.isArray(snap.data()?.read_by) ? snap.data().read_by : [];
      if (!existing.includes(username)) {
        await updateDoc(ref, { read_by: [...existing, username] });
      }
      return true;
    },

    async close() {
      // Firestore JS SDK doesn't require explicit pool teardown for server script
    },
  };

  return repo;
}
