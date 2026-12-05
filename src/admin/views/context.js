// Context layers: neutral background geography (settlement areas, bypass roads…) drawn on the
// map or imported from GeoJSON. Each feature belongs to one context legend item.

import { formatNumber } from '../../shared/format.js';
import { boundsOfCoords, coordsOf } from '../../shared/geo.js';
import { swatchHtml } from '../../shared/symbols.js';
import { createAdminMap, refreshOverlayData } from '../adminmap.js';
import { addDrawFeatures, createDraw, geometryOf, toDrawFeature } from '../draw.js';
import { contextRowsFromGeoJSON } from '../import.js';
import { busy, confirmDelete, esc, toast } from '../ui.js';

const DRAW_MODE = { context_area: 'polygon', context_line: 'linestring', context_point: 'point' };
const KIND_HINT = {
  context_area: 'انقر لإضافة رؤوس المساحة، ثم انقر على النقطة الأولى لإغلاقها.',
  context_line: 'انقر لإضافة نقاط الخط، ثم انقر على آخر نقطة مرة ثانية أو اضغط Enter.',
  context_point: 'انقر على موقع النقطة.',
};

export const contextView = {
  title: 'الطبقات السياقية',
  render(root, ctx) {
    let selectedId = null; // id | 'new' | null
    let draft = null; // { legend_item_id, name, geometry }
    let drawId = null; // Terra Draw feature id of the draft geometry
    let map = null;
    let draw = null;
    const model = () => ctx.model();

    root.innerHTML = `
      <header class="view-head">
        <h1>الطبقات السياقية</h1>
        <p>خلفية جغرافية محايدة تساعد على فهم الحواجز (مثل مواقع المستعمرات والطرق الالتفافية)، ويستطيع الزائر إخفاءها من مفتاح الخريطة. أنشئ الطبقات أولًا من «مفتاح الخريطة».</p>
      </header>
      <div class="map-layout">
        <aside class="crud-list">
          <div class="btn-row">
            <button type="button" class="btn btn-primary" data-add>＋ رسم عنصر</button>
            <button type="button" class="btn" data-import>استيراد GeoJSON…</button>
          </div>
          <div class="crud-items"></div>
        </aside>
        <section class="card map-editor"></section>
        <div class="admin-map-wrap"><div class="admin-map"></div><div class="map-hint" hidden></div></div>
      </div>
      <dialog class="import-dialog"></dialog>`;

    const itemsEl = root.querySelector('.crud-items');
    const editorEl = root.querySelector('.map-editor');
    const hintEl = root.querySelector('.map-hint');

    const setHint = (text) => {
      hintEl.hidden = !text;
      hintEl.textContent = text ?? '';
    };

    function renderList() {
      const m = model();
      if (!m.contextItems.length) {
        itemsEl.innerHTML = '<p class="warn">لا توجد طبقات سياقية بعد. أضف طبقة من «مفتاح الخريطة» (النوع: طبقة سياقية).</p>';
        return;
      }
      itemsEl.innerHTML = m.contextItems
        .map((item) => {
          const features = m.contextFeatures.filter((f) => f.legend_item_id === item.id);
          return `<h3 class="list-group"><span class="item-swatch">${swatchHtml(item)}</span>${esc(item.name)} <span class="muted">(${formatNumber(features.length)})</span></h3>
            <ul class="item-list">${features
              .map(
                (f) =>
                  `<li><button type="button" class="item${f.id === selectedId ? ' is-active' : ''}" data-id="${esc(f.id)}"><span class="item-label">${esc(f.name || 'بلا اسم')}</span></button></li>`,
              )
              .join('')}</ul>`;
        })
        .join('');
    }

    function clearDraw() {
      if (!draw) return;
      if (draw.getMode() !== 'static') draw.setMode('static');
      draw.clear();
      drawId = null;
      setHint('');
    }

    function loadDraftGeometry() {
      clearDraw();
      if (!draw || !draft?.geometry) return;
      const feature = toDrawFeature(draft.geometry, { legendId: draft.legend_item_id });
      const [id] = feature ? addDrawFeatures(draw, [feature]) : [];
      drawId = id ?? null;
      if (drawId) {
        draw.setMode('select');
        draw.selectFeature(drawId);
      }
    }

    function startDrawing() {
      const item = model().legendById.get(draft.legend_item_id);
      if (!draw || !item) return;
      clearDraw();
      draft.geometry = null;
      draw.setMode(DRAW_MODE[item.kind]);
      setHint(KIND_HINT[item.kind]);
      renderEditor();
    }

    function select(id) {
      selectedId = id;
      const m = model();
      const existing = id && id !== 'new' ? m.contextFeatures.find((f) => f.id === id) : null;
      draft = existing ? structuredClone(existing) : id === 'new' ? { legend_item_id: m.contextItems[0]?.id ?? '', name: '', geometry: null } : null;
      if (map) refreshOverlayData(map, m, { exceptContextId: existing?.id });
      renderList();
      renderEditor();
      loadDraftGeometry();
      const bounds = draft?.geometry && boundsOfCoords(coordsOf(draft.geometry));
      if (bounds && map) map.fitBounds(bounds, { padding: 80, maxZoom: 15, duration: 500 });
    }

    function renderEditor() {
      const m = model();
      if (!draft) {
        editorEl.innerHTML = '<p class="muted editor-empty">اختر عنصرًا من القائمة لتعديله، أو اضغط «رسم عنصر».</p>';
        return;
      }
      const isNew = selectedId === 'new';
      const editable = !draft.geometry || ['Polygon', 'LineString', 'Point'].includes(draft.geometry.type);
      editorEl.innerHTML = `
        <h2>${isNew ? 'عنصر جديد' : 'تعديل العنصر'}</h2>
        <form class="form" novalidate>
          <div class="form-fields">
            <div class="field field-wide"><label class="field-label" for="ctx-layer">الطبقة</label>
              <select id="ctx-layer" ${isNew ? '' : 'disabled'}>${m.contextItems
                .map((i) => `<option value="${esc(i.id)}"${i.id === draft.legend_item_id ? ' selected' : ''}>${esc(i.name)}</option>`)
                .join('')}</select></div>
            <div class="field field-wide"><label class="field-label" for="ctx-name">الاسم (اختياري)</label>
              <input id="ctx-name" dir="auto" value="${esc(draft.name ?? '')}"></div>
          </div>
          <p class="${draft.geometry ? 'muted' : 'warn'}">${
            draft.geometry
              ? editable
                ? 'الشكل مرسوم. اسحب نقاطه على الخريطة لتعديله.'
                : 'هذا العنصر مستورد بشكل مركّب لا يمكن تعديله هنا؛ يمكن تعديل اسمه أو حذفه.'
              : 'لم يُرسم الشكل بعد.'
          }</p>
          <div class="form-actions">
            <button type="submit" class="btn btn-primary">حفظ</button>
            ${editable ? `<button type="button" class="btn" data-redraw>${draft.geometry ? 'إعادة الرسم' : 'ارسم على الخريطة'}</button>` : ''}
            ${isNew ? '' : '<button type="button" class="btn btn-danger" data-delete>حذف</button>'}
            <button type="button" class="btn btn-quiet" data-cancel>إغلاق</button>
          </div>
        </form>`;
    }

    editorEl.addEventListener('change', (e) => {
      if (e.target.id === 'ctx-layer') {
        draft.legend_item_id = e.target.value;
        if (!draft.geometry) startDrawing();
      }
    });
    editorEl.addEventListener('input', (e) => {
      if (e.target.id === 'ctx-name') draft.name = e.target.value;
    });
    editorEl.addEventListener('click', async (e) => {
      const t = e.target.closest('button');
      if (!t) return;
      if (t.matches('[data-redraw]')) startDrawing();
      else if (t.matches('[data-cancel]')) {
        clearDraw();
        select(null);
      } else if (t.matches('[data-delete]')) {
        if (!confirmDelete(`«${draft.name || 'هذا العنصر'}»`)) return;
        const ok = await busy(t, async () => (await ctx.remove('context_features', selectedId), true));
        if (!ok) return;
        toast('تم الحذف');
        clearDraw();
        select(null);
      }
    });
    editorEl.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (drawId && draw?.getSnapshotFeature(drawId)) draft.geometry = geometryOf(draw, drawId);
      if (!draft.geometry) return toast('ارسم الشكل على الخريطة أولًا.', 'error');
      const row = { legend_item_id: draft.legend_item_id, name: draft.name ?? '', geometry: draft.geometry };
      const saved = await busy(e.target.querySelector('[type=submit]'), () => ctx.save('context_features', row, selectedId === 'new' ? null : selectedId));
      if (!saved) return;
      toast('تم الحفظ');
      clearDraw();
      select(null);
      if (map) refreshOverlayData(map, model());
    });

    // ----- import -----
    const dialog = root.querySelector('.import-dialog');
    root.querySelector('[data-import]').addEventListener('click', () => {
      const m = model();
      if (!m.contextItems.length) return toast('أنشئ طبقة سياقية أولًا من «مفتاح الخريطة».', 'error');
      let pending = null;
      dialog.innerHTML = `
        <form method="dialog" class="dialog-inner">
          <h2>استيراد عناصر سياقية</h2>
          <p>ملف GeoJSON (مثلًا من QGIS أو geojson.io). تُستورد فقط الأشكال المناسبة لنوع الطبقة.</p>
          <label class="field-label">إلى الطبقة
            <select data-layer>${m.contextItems.map((i) => `<option value="${esc(i.id)}">${esc(i.name)}</option>`).join('')}</select>
          </label>
          <input type="file" accept=".geojson,.json,application/geo+json,application/json">
          <div class="import-preview"></div>
          <div class="form-actions">
            <button type="button" class="btn btn-primary" data-go disabled>استيراد</button>
            <button value="cancel" class="btn btn-quiet">إغلاق</button>
          </div>
        </form>`;
      const go = dialog.querySelector('[data-go]');
      const previewEl = dialog.querySelector('.import-preview');
      let parsed = null;
      const preview = () => {
        if (!parsed) return;
        pending = contextRowsFromGeoJSON(parsed, m.legendById.get(dialog.querySelector('[data-layer]').value));
        previewEl.innerHTML = `<p><b>${formatNumber(pending.rows.length)}</b> عنصرًا جاهزًا.${pending.skipped ? ` <span class="warn">سيُتجاهل ${formatNumber(pending.skipped)} لعدم توافق الشكل.</span>` : ''}</p>`;
        go.disabled = !pending.rows.length;
      };
      dialog.querySelector('input[type=file]').addEventListener('change', async (e) => {
        try {
          parsed = JSON.parse(await e.target.files[0].text());
          preview();
        } catch (err) {
          previewEl.innerHTML = `<p class="warn">تعذّرت قراءة الملف: ${esc(err.message)}</p>`;
        }
      });
      dialog.querySelector('[data-layer]').addEventListener('change', preview);
      go.addEventListener('click', async () => {
        const saved = await busy(go, () => ctx.saveMany('context_features', pending.rows));
        if (!saved) return;
        toast(`استُورد ${formatNumber(saved.length)} عنصرًا`);
        dialog.close();
        if (map) refreshOverlayData(map, model());
        renderList();
      });
      dialog.showModal();
    });

    // ----- list + map -----
    root.querySelector('[data-add]').addEventListener('click', () => {
      if (!model().contextItems.length) return toast('أنشئ طبقة سياقية أولًا من «مفتاح الخريطة».', 'error');
      select('new');
      startDrawing();
    });
    itemsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.item');
      if (btn) select(btn.dataset.id);
    });

    renderList();
    renderEditor();

    createAdminMap(root.querySelector('.admin-map'), ctx).then((m) => {
      map = m;
      draw = createDraw(map, (f) => model().legendById.get(f.properties?.legendId ?? draft?.legend_item_id)?.color ?? '#2b2b2b');
      draw.on('finish', (id, context) => {
        if (context.action !== 'draw' || !draft) return;
        drawId = id;
        draw.updateFeatureProperties(id, { legendId: draft.legend_item_id });
        draft.geometry = geometryOf(draw, id);
        draw.setMode('select');
        draw.selectFeature(id);
        setHint('');
        renderEditor();
      });
      if (draft) {
        refreshOverlayData(map, model(), { exceptContextId: selectedId });
        if (selectedId === 'new' && !draft.geometry) startDrawing();
        else loadDraftGeometry();
      }
    });

    return () => {
      try {
        draw?.stop();
      } catch {
        /* ignore */
      }
      map?.remove();
    };
  },
};
