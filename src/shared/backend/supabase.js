// Supabase backend: Postgres tables (read for everyone, write for the admin account via RLS),
// Auth (one email+password account) and Storage (bucket "media").

import { createClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '../config.js';

const PAGE = 1000;

function friendlyError(error) {
  const msg = String(error?.message ?? error ?? '');
  const code = error?.code ?? '';
  let text;
  if (code === '42501' || /row-level security|permission denied/i.test(msg) || code === 'PGRST116') {
    text = 'لا يملك هذا الحساب صلاحية التعديل. تأكد من تسجيل الدخول بحساب المسؤول.';
  } else if (/Failed to fetch|NetworkError|fetch failed/i.test(msg)) {
    text = 'تعذّر الاتصال بالخادم. تحقّق من الاتصال بالإنترنت.';
  } else if (/Invalid login credentials/i.test(msg)) {
    text = 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
  } else if (/JWT expired/i.test(msg)) {
    text = 'انتهت الجلسة. سجّل الدخول من جديد.';
  } else {
    text = `حدث خطأ: ${msg}`;
  }
  const err = new Error(text);
  err.cause = error;
  return err;
}

function check({ data, error }) {
  if (error) throw friendlyError(error);
  return data;
}

export function createSupabaseBackend() {
  const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true },
  });

  return {
    mode: 'supabase',

    async list(table) {
      const rows = [];
      for (let from = 0; ; from += PAGE) {
        const page = check(await client.from(table).select('*').order('id').range(from, from + PAGE - 1));
        rows.push(...page);
        if (page.length < PAGE) return rows;
      }
    },

    async insert(table, row) {
      return check(await client.from(table).insert(row).select().single());
    },

    async update(table, id, patch) {
      return check(await client.from(table).update(patch).eq('id', id).select().single());
    },

    async remove(table, id) {
      check(await client.from(table).delete().eq('id', id));
    },

    async insertMany(table, rows) {
      const out = [];
      for (let i = 0; i < rows.length; i += 500) {
        out.push(...check(await client.from(table).insert(rows.slice(i, i + 500)).select()));
      }
      return out;
    },

    /** Replaces the whole table (backup restore). */
    async replaceAll(table, rows) {
      if (table === 'site_settings') {
        if (rows[0]) check(await client.from(table).upsert({ ...rows[0], id: 1 }));
        return;
      }
      check(await client.from(table).delete().not('id', 'is', null));
      for (let i = 0; i < rows.length; i += 500) check(await client.from(table).insert(rows.slice(i, i + 500)));
    },

    async upload(file, folder = 'uploads') {
      const ext = (file.name.match(/\.[a-z0-9]+$/i)?.[0] ?? '').toLowerCase();
      const path = `${folder}/${crypto.randomUUID()}${ext}`;
      check(await client.storage.from('media').upload(path, file, { contentType: file.type || undefined, upsert: false }));
      return client.storage.from('media').getPublicUrl(path).data.publicUrl;
    },

    auth: {
      needsLogin: true,
      async user() {
        const { data } = await client.auth.getSession();
        return data.session?.user ?? null;
      },
      async signIn(email, password) {
        check(await client.auth.signInWithPassword({ email, password }));
      },
      async signOut() {
        await client.auth.signOut();
      },
      onChange(cb) {
        client.auth.onAuthStateChange((_event, session) => cb(session?.user ?? null));
      },
    },
  };
}
