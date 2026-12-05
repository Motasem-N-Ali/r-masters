// Local backend: everything in this browser's localStorage, preloaded with demo data.
// Used automatically when Supabase is not configured, so the site can be tried right away.

import { TABLES } from '../config.js';
import { DEMO_TABLES } from './demo-data.js';

const KEY = 'thesis-map:local-db:v1';

function load() {
  const raw = localStorage.getItem(KEY);
  if (raw) {
    try {
      return JSON.parse(raw);
    } catch {
      /* fall through to demo data */
    }
  }
  const db = structuredClone(DEMO_TABLES);
  save(db);
  return db;
}

function save(db) {
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    throw new Error('امتلأت مساحة التخزين في المتصفح. احذف بعض الصور أو استخدم Supabase.');
  }
}

function rows(db, table) {
  if (!TABLES.includes(table)) throw new Error(`Unknown table ${table}`);
  db[table] ??= [];
  return db[table];
}

export function createLocalBackend() {
  return {
    mode: 'local',

    async list(table) {
      return structuredClone(rows(load(), table));
    },

    async insert(table, row) {
      const db = load();
      const record = { id: crypto.randomUUID(), created_at: new Date().toISOString(), ...row };
      rows(db, table).push(record);
      save(db);
      return structuredClone(record);
    },

    async update(table, id, patch) {
      const db = load();
      const list = rows(db, table);
      const i = list.findIndex((r) => r.id === id);
      if (i < 0) throw new Error('العنصر غير موجود (ربما حُذف).');
      list[i] = { ...list[i], ...patch, id };
      save(db);
      return structuredClone(list[i]);
    },

    async remove(table, id) {
      const db = load();
      db[table] = rows(db, table).filter((r) => r.id !== id);
      // Mirror the database's ON DELETE rules.
      if (table === 'checkpoints') db.social_posts = rows(db, 'social_posts').filter((p) => p.checkpoint_id !== id);
      if (table === 'legend_items') {
        db.context_features = rows(db, 'context_features').filter((f) => f.legend_item_id !== id);
        db.checkpoints = rows(db, 'checkpoints').map((c) => (c.category_id === id ? { ...c, category_id: null } : c));
      }
      save(db);
    },

    async insertMany(table, newRows) {
      const db = load();
      const records = newRows.map((row) => ({ id: crypto.randomUUID(), created_at: new Date().toISOString(), ...row }));
      rows(db, table).push(...records);
      save(db);
      return structuredClone(records);
    },

    async replaceAll(table, newRows) {
      const db = load();
      db[table] = table === 'site_settings' ? newRows.slice(0, 1).map((r) => ({ ...r, id: 1 })) : structuredClone(newRows);
      save(db);
    },

    async upload(file) {
      if (file.size > 400 * 1024) throw new Error('في الوضع المحلي يجب ألا يتجاوز حجم الملف ٤٠٠ كيلوبايت.');
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
    },

    /** Local mode only: put the demo data back. */
    resetDemo() {
      save(structuredClone(DEMO_TABLES));
    },

    auth: {
      needsLogin: false,
      async user() {
        return { email: 'local' };
      },
      async signIn() {},
      async signOut() {},
      onChange() {},
    },
  };
}
