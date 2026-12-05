// Public map ( / ): lands straight on the interactive map.

import 'maplibre-gl/dist/maplibre-gl.css';
import '../shared/fonts.js';
import '../shared/base.css';
import './map.css';

import { createBaseMap, whenLoaded } from '../shared/basemap.js';
import { loadForMap, readSnapshotFile } from '../shared/store.js';
import { buildModel, checkpointIdsForTag } from '../shared/model.js';
import { escapeHtml, formatNumber } from '../shared/format.js';
import { boundsOfCoords, coordsOf, routeFeatures } from '../shared/geo.js';
import {
  installOverlays,
  setCheckpointEmphasis,
  setHiddenCategories,
  setJourney,
  setLegendLayersVisible,
  setSelectedCheckpoint,
} from '../shared/overlays.js';
import { registerServiceWorker, warmOfflineCache } from '../shared/offline.js';
import { createPanel } from './panel.js';
import { createCards } from './cards.js';
import { createLegend } from './legend.js';
import { createAbout } from './about.js';

const $ = (id) => document.getElementById(id);

const state = {
  model: buildModel(null),
  origin: 'live',
  mode: null,
  exportedAt: null,
  offline: 'unsupported',
  hidden: new Set(),
  tagId: '',
  emphasis: null, // checkpoint ids highlighted by the subject filter, or null
  interviewId: null,
};

registerServiceWorker();

const map = createBaseMap('map', { padding: 40 });
map.on('error', (e) => console.warn('[map]', e.error?.message ?? e));
if (import.meta.env.DEV) window.__map = map;

const panel = createPanel($('panel'), {
  getModel: () => state.model,
  onClose: closePanel,
  onShowInterview: showInterview,
  onHideInterview: () => showInterview(null),
  onOpenCheckpoint: (id) => openCheckpoint(id, { tab: 'interviews', interviewId: state.interviewId }),
  onTabChange: updateHash,
});

const cards = createCards(map, {
  getModel: () => state.model,
  getSelectedId: () => panel.currentId(),
  getEmphasis: () => state.emphasis,
  onOpen: (id) => openCheckpoint(id),
});

const legend = createLegend($('legend'), $('legend-toggle'), {
  getModel: () => state.model,
  isHidden: (id) => state.hidden.has(id),
  onToggleItem: (id) => {
    if (state.hidden.has(id)) state.hidden.delete(id);
    else state.hidden.add(id);
    applyVisibility();
  },
  onShowAll: () => {
    state.hidden.clear();
    applyVisibility();
  },
});

const about = createAbout($('about'), $('about-toggle'), { getState: () => state });

// ---------------------------------------------------------------------------------------------
// Data

async function applyData(snapshot, origin) {
  state.model = buildModel(snapshot);
  state.origin = origin;
  state.exportedAt = snapshot?.exported_at ?? null;
  state.hidden = new Set(state.model.legend.filter((i) => i.visible_default === false).map((i) => i.id));
  await installOverlays(map, state.model, { cardZoom: state.model.settings.card_zoom });
  applyVisibility();
  renderTagFilter();
  applyTagFilter();
  renderTitle();
  renderStatus();
  legend.render();
  about.render();
  cards.listen();
  cards.rebuild();
  if (panel.isOpen()) {
    if (state.model.checkpointById.has(panel.currentId())) panel.refresh();
    else closePanel();
  }
  if (state.interviewId) setJourney(map, state.model.interviewById.get(state.interviewId) ?? null);
}

function applyVisibility() {
  const hiddenCategories = state.model.categories.filter((c) => state.hidden.has(c.id)).map((c) => c.id);
  setHiddenCategories(map, hiddenCategories);
  for (const item of state.model.legend) {
    if (item.kind !== 'checkpoint') setLegendLayersVisible(map, item.id, !state.hidden.has(item.id));
  }
  legend.render();
  map.once('idle', () => cards.update());
}

function renderTitle() {
  const title = state.model.settings.about_title;
  $('site-title').hidden = !title;
  $('site-title').innerHTML = title ? `<h1>${escapeHtml(title)}</h1>` : '';
}

function renderStatus() {
  const el = $('status');
  const messages = {
    cache: 'تعذّر الاتصال بالخادم — تعرض الخريطة آخر نسخة محفوظة على هذا الجهاز.',
    bundled: 'تعذّر الاتصال بالخادم — تعرض الخريطة النسخة المرفقة مع الموقع.',
    file: 'تعرض الخريطة بيانات من ملف نسخة احتياطية.',
    empty: 'تعذّر تحميل البيانات. اسحب ملف نسخة احتياطية (JSON) إلى الخريطة، أو',
  };
  let html = messages[state.origin] ?? '';
  if (state.origin === 'empty') html += ` <label class="linklike">اختر الملف<input type="file" accept="application/json,.json" hidden></label>`;
  if (state.origin === 'live' && state.mode === 'local') html = 'وضع محلي تجريبي: البيانات المعروضة أمثلة محفوظة في هذا المتصفح فقط.';
  el.hidden = !html;
  el.innerHTML = html;
  el.querySelector('input[type=file]')?.addEventListener('change', (e) => loadSnapshotFile(e.target.files[0]));
}

async function loadSnapshotFile(file) {
  if (!file) return;
  try {
    const snapshot = await readSnapshotFile(file);
    await applyData(snapshot, 'file');
  } catch (err) {
    alert(err.message);
  }
}

// ---------------------------------------------------------------------------------------------
// Subject (tag) filter

function renderTagFilter() {
  const { tags } = state.model;
  $('tag-filter-wrap').hidden = !tags.length;
  if (!tags.some((t) => t.id === state.tagId)) state.tagId = '';
  $('tag-filter').innerHTML =
    `<option value="">كل المواضيع</option>` +
    tags.map((t) => `<option value="${escapeHtml(t.id)}"${t.id === state.tagId ? ' selected' : ''}>${escapeHtml(t.name)}</option>`).join('');
}

function applyTagFilter() {
  const note = $('filter-note');
  if (!state.tagId) {
    state.emphasis = null;
    note.hidden = true;
  } else {
    state.emphasis = checkpointIdsForTag(state.model, state.tagId);
    const tag = state.model.tagById.get(state.tagId);
    note.hidden = false;
    note.innerHTML = `${formatNumber(state.emphasis.length)} ${state.emphasis.length === 1 ? 'حاجز' : 'حواجز'} في مقابلات عن «${escapeHtml(tag?.name ?? '')}» <button type="button" class="linklike" id="clear-filter">إلغاء التصفية</button>`;
    $('clear-filter').addEventListener('click', () => {
      state.tagId = '';
      $('tag-filter').value = '';
      applyTagFilter();
    });
  }
  setCheckpointEmphasis(map, state.emphasis);
  cards.restyle();
}

$('tag-filter').addEventListener('change', (e) => {
  state.tagId = e.target.value;
  applyTagFilter();
});

// ---------------------------------------------------------------------------------------------
// Panel, journeys, camera

function cameraPadding() {
  const panelWidth = panel.isOpen() && window.innerWidth > 700 ? panel.width() : 0;
  return { top: 70, bottom: 50, left: 50, right: panelWidth + 50 };
}

function openCheckpoint(id, { tab = 'overview', interviewId = null, fly = true } = {}) {
  const cp = state.model.checkpointById.get(id);
  if (!cp) return;
  // Keep a journey on the map only while it passes through the opened checkpoint.
  const keep = interviewId && state.model.interviewById.get(interviewId)?.checkpoint_ids.includes(id);
  if (!keep && state.interviewId) showInterview(null, { fit: false });
  panel.open(id, keep ? { tab, interviewId } : { tab: tab === 'interviews' && !keep ? 'overview' : tab });
  setSelectedCheckpoint(map, id);
  cards.hidePopup();
  cards.restyle();
  if (fly) {
    map.easeTo({
      center: [Number(cp.lng), Number(cp.lat)],
      zoom: Math.max(map.getZoom(), Math.min(state.model.settings.card_zoom, 13)),
      padding: cameraPadding(),
      duration: 700,
    });
  }
  updateHash();
}

function closePanel() {
  panel.close();
  setSelectedCheckpoint(map, null);
  showInterview(null, { fit: false });
  cards.restyle();
  map.easeTo({ padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: 300 });
  updateHash();
}

function showInterview(interview, { fit = true } = {}) {
  state.interviewId = interview?.id ?? null;
  setJourney(map, interview ?? null);
  if (interview && fit) {
    const coords = routeFeatures(interview.routes).flatMap((f) => coordsOf(f.geometry));
    for (const id of interview.checkpoint_ids) {
      const cp = state.model.checkpointById.get(id);
      if (cp) coords.push([Number(cp.lng), Number(cp.lat)]);
    }
    const bounds = boundsOfCoords(coords);
    if (bounds) map.fitBounds(bounds, { padding: cameraPadding(), maxZoom: 15, duration: 900 });
  }
  updateHash();
}

// Deep links (#/cp/<id>/iv/<id>) so a presenter can bookmark a precise view.
function updateHash() {
  const id = panel.currentId();
  let hash = '';
  if (id) {
    hash = `#/cp/${id}`;
    if (state.interviewId) hash += `/iv/${state.interviewId}`;
  }
  if (location.hash !== hash) history.replaceState(null, '', hash || location.pathname + location.search);
}

function restoreFromHash() {
  const m = location.hash.match(/^#\/cp\/([^/]+)(?:\/iv\/([^/]+))?/);
  if (!m) return;
  const [, cpId, ivId] = m;
  if (ivId && state.model.interviewById.has(ivId)) {
    openCheckpoint(cpId, { tab: 'interviews', interviewId: ivId, fly: false });
    showInterview(state.model.interviewById.get(ivId));
  } else openCheckpoint(cpId);
}

// ---------------------------------------------------------------------------------------------
// Keyboard, drag-and-drop backup files

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || $('about').open) return;
  if (legend.isOpen()) legend.setOpen(false);
  else if (panel.isOpen()) closePanel();
});

let dragDepth = 0;
document.addEventListener('dragenter', (e) => {
  if (![...(e.dataTransfer?.types ?? [])].includes('Files')) return;
  dragDepth++;
  $('drop-hint').hidden = false;
});
document.addEventListener('dragleave', () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (!dragDepth) $('drop-hint').hidden = true;
});
document.addEventListener('dragover', (e) => e.preventDefault());
document.addEventListener('drop', (e) => {
  e.preventDefault();
  dragDepth = 0;
  $('drop-hint').hidden = true;
  const file = e.dataTransfer?.files?.[0];
  if (file) loadSnapshotFile(file);
});

// ---------------------------------------------------------------------------------------------
// Start

Promise.all([whenLoaded(map), loadForMap()]).then(async ([, result]) => {
  state.mode = result.mode ?? null;
  if (result.error) console.warn('[data]', result.error);
  await applyData(result.snapshot, result.origin);
  restoreFromHash();
  const media = [
    ...state.model.checkpoints.map((c) => c.thumbnail_url),
    ...state.model.legend.map((i) => (i.symbol === 'custom' ? i.symbol_url : null)),
  ].filter(Boolean);
  warmOfflineCache(media, (status) => {
    state.offline = status;
    about.render();
  });
});
