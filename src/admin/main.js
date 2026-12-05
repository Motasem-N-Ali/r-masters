// Admin panel ( /admin/ ): login (Supabase mode), navigation, and the shared data context.

import 'maplibre-gl/dist/maplibre-gl.css';
import '../shared/fonts.js';
import '../shared/base.css';
import './admin.css';

import { getBackend, fetchSnapshot } from '../shared/backend/index.js';
import { buildModel } from '../shared/model.js';
import { MAP_URL } from '../shared/config.js';
import { registerServiceWorker } from '../shared/offline.js';
import { busy, esc, toast } from './ui.js';
import { checkpointsView } from './views/checkpoints.js';
import { interviewsView } from './views/interviews.js';
import { contextView } from './views/context.js';
import { fieldsView, legendView, postsView, tagsView } from './views/simple.js';
import { settingsView } from './views/settings.js';
import { backupView } from './views/backup.js';

const SECTIONS = [
  { id: 'checkpoints', view: checkpointsView, icon: '⊠' },
  { id: 'interviews', view: interviewsView, icon: '✎' },
  { id: 'posts', view: postsView, icon: '💬' },
  { id: 'legend', view: legendView, icon: '▦' },
  { id: 'fields', view: fieldsView, icon: '☰' },
  { id: 'tags', view: tagsView, icon: '#' },
  { id: 'context', view: contextView, icon: '◩' },
  { id: 'about', view: settingsView, icon: 'ⓘ' },
  { id: 'backup', view: backupView, icon: '⇩' },
];

const app = document.getElementById('admin-root');
let routeHandler = null; // the current session's hashchange listener (replaced on re-login)
registerServiceWorker();

/** Mirrors the database's ON DELETE rules in the local copy. */
function cascadeLocal(db, table, id) {
  if (table === 'checkpoints') db.social_posts = db.social_posts.filter((p) => p.checkpoint_id !== id);
  if (table === 'legend_items') {
    db.context_features = db.context_features.filter((f) => f.legend_item_id !== id);
    db.checkpoints = db.checkpoints.map((c) => (c.category_id === id ? { ...c, category_id: null } : c));
  }
}

function createContext(backend, tables) {
  let db = tables;
  let cached = null;
  const ctx = {
    backend,
    dirty: false,
    model() {
      cached ??= buildModel({ tables: db });
      return cached;
    },
    setDirty(v) {
      ctx.dirty = v;
    },
    async save(table, row, id) {
      const saved = id ? await backend.update(table, id, row) : await backend.insert(table, row);
      db = { ...db, [table]: id ? db[table].map((r) => (r.id === id ? saved : r)) : [...db[table], saved] };
      cached = null;
      return saved;
    },
    async saveMany(table, rows) {
      const saved = await backend.insertMany(table, rows);
      db = { ...db, [table]: [...db[table], ...saved] };
      cached = null;
      return saved;
    },
    async saveSettings(row) {
      let saved;
      try {
        saved = await backend.update('site_settings', 1, row);
      } catch {
        saved = await backend.insert('site_settings', { ...row, id: 1 });
      }
      db = { ...db, site_settings: [saved] };
      cached = null;
      return saved;
    },
    async remove(table, id) {
      await backend.remove(table, id);
      db = { ...db, [table]: db[table].filter((r) => r.id !== id) };
      cascadeLocal(db, table, id);
      cached = null;
    },
    async reload() {
      db = (await fetchSnapshot(backend)).tables;
      cached = null;
    },
    upload: (file, folder) => backend.upload(file, folder),
  };
  return ctx;
}

// ---------------------------------------------------------------------------------------------

function renderLogin(backend, message = '') {
  app.innerHTML = `
    <main class="login">
      <form class="card login-card" novalidate>
        <h1>لوحة الإدارة</h1>
        <p class="muted">خريطة الحواجز — تسجيل الدخول</p>
        <label class="field-label" for="email">البريد الإلكتروني</label>
        <input id="email" type="email" autocomplete="username" dir="ltr" required>
        <label class="field-label" for="password">كلمة المرور</label>
        <input id="password" type="password" autocomplete="current-password" dir="ltr" required>
        <p class="warn" role="alert"${message ? '' : ' hidden'}>${esc(message)}</p>
        <button type="submit" class="btn btn-primary">دخول</button>
        <a class="muted small" href="${MAP_URL}">← العودة إلى الخريطة</a>
      </form>
    </main>`;
  const form = app.querySelector('form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = form.querySelector('#email').value.trim();
    const password = form.querySelector('#password').value;
    try {
      form.querySelector('[type=submit]').disabled = true;
      await backend.auth.signIn(email, password);
      await start(backend);
    } catch (err) {
      renderLogin(backend, err.message);
    }
  });
  form.querySelector('#email').focus();
}

async function start(backend) {
  app.innerHTML = '<p class="loading">جارٍ تحميل البيانات…</p>';
  let snapshot;
  try {
    snapshot = await fetchSnapshot(backend);
  } catch (err) {
    app.innerHTML = `<main class="login"><div class="card login-card"><h1>تعذّر تحميل البيانات</h1><p class="warn">${esc(err.message)}</p><button class="btn btn-primary" onclick="location.reload()">إعادة المحاولة</button></div></main>`;
    return;
  }
  const ctx = createContext(backend, snapshot.tables);
  const user = await backend.auth.user();
  const local = backend.mode === 'local';

  app.innerHTML = `
    <div class="shell">
      <header class="topbar">
        <div class="brand"><span class="brand-mark" aria-hidden="true">⊠</span> لوحة الإدارة</div>
        <span class="mode ${local ? 'mode-local' : 'mode-live'}">${local ? 'وضع محلي: البيانات في هذا المتصفح فقط' : 'متصل بقاعدة البيانات'}</span>
        <div class="topbar-end">
          <a class="btn btn-sm" href="${MAP_URL}" target="_blank" rel="noopener">فتح الخريطة ↗</a>
          ${local ? '' : `<span class="muted small" dir="ltr">${esc(user?.email ?? '')}</span><button type="button" class="btn btn-sm btn-quiet" data-logout>خروج</button>`}
        </div>
      </header>
      <nav class="sidenav" aria-label="أقسام لوحة الإدارة">
        ${SECTIONS.map((s) => `<a href="#/${s.id}" data-section="${s.id}"><span class="nav-icon" aria-hidden="true">${s.icon}</span>${esc(s.view.title)}</a>`).join('')}
      </nav>
      <main class="view" id="view"></main>
    </div>`;

  app.querySelector('[data-logout]')?.addEventListener('click', async (e) => {
    if (ctx.dirty && !window.confirm('لديك تغييرات غير محفوظة. الخروج على أي حال؟')) return;
    await busy(e.currentTarget, () => backend.auth.signOut());
    location.hash = '';
    renderLogin(backend);
  });

  let cleanup = null;
  let current = null;
  const viewEl = app.querySelector('#view');

  function route() {
    const id = location.hash.replace(/^#\//, '') || 'checkpoints';
    const section = SECTIONS.find((s) => s.id === id) ?? SECTIONS[0];
    if (section.id === current) return;
    if (ctx.dirty && !window.confirm('لديك تغييرات غير محفوظة. هل تريد مغادرة هذا القسم وتجاهلها؟')) {
      history.replaceState(null, '', `#/${current}`);
      return;
    }
    ctx.setDirty(false);
    try {
      cleanup?.();
    } catch {
      /* ignore */
    }
    current = section.id;
    for (const a of app.querySelectorAll('.sidenav a')) a.toggleAttribute('aria-current', a.dataset.section === section.id);
    viewEl.innerHTML = '';
    viewEl.className = `view view-${section.id}`;
    cleanup = section.view.render(viewEl, ctx) ?? null;
    document.title = `${section.view.title} — لوحة الإدارة`;
  }

  if (routeHandler) window.removeEventListener('hashchange', routeHandler);
  routeHandler = route;
  window.addEventListener('hashchange', route);
  window.onbeforeunload = (e) => {
    if (ctx.dirty) e.preventDefault();
  };
  route();
}

(async () => {
  try {
    const backend = await getBackend();
    if (backend.auth.needsLogin && !(await backend.auth.user())) renderLogin(backend);
    else await start(backend);
  } catch (err) {
    console.error(err);
    toast(err.message, 'error');
  }
})();
