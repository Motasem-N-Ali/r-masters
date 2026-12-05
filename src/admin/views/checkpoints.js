// Checkpoints: list + form + map. Click the map to place a new checkpoint, drag the pin to move
// one. Bulk import from CSV or GeoJSON.

import { maplibregl } from '../../shared/basemap.js';
import { setSelectedCheckpoint } from '../../shared/overlays.js';
import { formatNumber } from '../../shared/format.js';
import { isValidLngLat } from '../../shared/geo.js';
import { swatchHtml } from '../../shared/symbols.js';
import { createAdminMap, refreshOverlayData } from '../adminmap.js';
import { recordsFromText, toCheckpointRows } from '../import.js';
import { busy, confirmDelete, esc, renderForm, toast } from '../ui.js';
import { splitOptions } from './simple.js';

function pinElement() {
  const el = document.createElement('div');
  el.className = 'edit-pin';
  el.innerHTML = '<svg viewBox="0 0 32 44" width="32" height="44"><path d="M16 43S2 26 2 16a14 14 0 0 1 28 0c0 10-14 27-14 27Z" fill="#1b5fc1" stroke="#fff" stroke-width="2.5"/><circle cx="16" cy="16" r="5.5" fill="#fff"/></svg>';
  return el;
}

export const checkpointsView = {
  title: 'الحواجز',
  render(root, ctx) {
    let selectedId = null; // id | 'new' | null
    let placing = false; // next map click sets the location
    let form = null;
    let map = null;
    let pin = null;
    let query = '';

    root.innerHTML = `
      <header class="view-head">
        <h1>الحواجز</h1>
        <p>أضف حاجزًا بالضغط على «حاجز جديد» ثم النقر على مكانه في الخريطة، أو استورد قائمة جاهزة. اسحب الدبوس الأزرق لتعديل الموقع.</p>
      </header>
      <div class="map-layout">
        <aside class="crud-list">
          <div class="btn-row">
            <button type="button" class="btn btn-primary" data-add>＋ حاجز جديد</button>
            <button type="button" class="btn" data-import>استيراد…</button>
          </div>
          <input type="search" class="search" placeholder="بحث بالاسم…" aria-label="بحث في الحواجز">
          <p class="list-count muted"></p>
          <div class="crud-items"></div>
        </aside>
        <section class="card map-editor"></section>
        <div class="admin-map-wrap"><div class="admin-map"></div><p class="map-hint" hidden></p></div>
      </div>
      <dialog class="import-dialog"></dialog>`;

    const itemsEl = root.querySelector('.crud-items');
    const editorEl = root.querySelector('.map-editor');
    const hintEl = root.querySelector('.map-hint');

    const model = () => ctx.model();

    function renderList() {
      const m = model();
      const q = query.trim();
      const rows = q ? m.checkpoints.filter((c) => c.name.includes(q)) : m.checkpoints;
      root.querySelector('.list-count').textContent = `${formatNumber(rows.length)} من ${formatNumber(m.checkpoints.length)}`;
      itemsEl.innerHTML = rows.length
        ? `<ul class="item-list">${rows
            .map((c) => {
              const cat = m.legendById.get(c.category_id);
              return `<li><button type="button" class="item${c.id === selectedId ? ' is-active' : ''}" data-id="${esc(c.id)}">
                <span class="item-label"><span class="item-swatch">${cat ? swatchHtml(cat) : ''}</span>${esc(c.name)}</span>
                <span class="item-sub">${cat ? esc(cat.name) : 'بلا فئة'}</span></button></li>`;
            })
            .join('')}</ul>`
        : `<p class="muted">${q ? 'لا نتائج.' : 'لا توجد حواجز بعد.'}</p>`;
    }

    function setHint(text) {
      hintEl.hidden = !text;
      hintEl.textContent = text ?? '';
    }

    function setPin(rawLng, rawLat) {
      if (!map) return;
      const num = (x) => (x === null || x === undefined || x === '' ? NaN : Number(x));
      const lng = num(rawLng);
      const lat = num(rawLat);
      if (!isValidLngLat(lng, lat)) {
        pin?.remove();
        pin = null;
        return;
      }
      if (!pin) {
        pin = new maplibregl.Marker({ element: pinElement(), anchor: 'bottom', draggable: true }).setLngLat([lng, lat]).addTo(map);
        pin.on('dragend', () => {
          const p = pin.getLngLat();
          form?.setValue('lng', Number(p.lng.toFixed(6)));
          form?.setValue('lat', Number(p.lat.toFixed(6)));
        });
      } else pin.setLngLat([lng, lat]);
    }

    function defs() {
      const m = model();
      const fieldDefs = m.fields.map((f) => {
        const base = { name: `field:${f.id}`, label: f.unit ? `${f.label} (${f.unit})` : f.label };
        if (f.type === 'number') return { ...base, type: 'number' };
        if (f.type === 'select') return { ...base, type: 'select', options: [{ value: '', label: '—' }, ...splitOptions(f.options).map((o) => ({ value: o, label: o }))] };
        return base;
      });
      return [
        { name: 'name', label: 'اسم الحاجز', required: true, wide: true },
        {
          name: 'category_id',
          label: 'الفئة (الرمز على الخريطة)',
          type: 'select',
          options: [{ value: '', label: '— بلا فئة —' }, ...m.categories.map((c) => ({ value: c.id, label: c.name }))],
          help: m.categories.length ? '' : 'لا توجد فئات بعد. أضفها من «مفتاح الخريطة».',
        },
        { name: 'description', label: 'وصف', type: 'textarea', rows: 5, wide: true },
        { name: 'lat', label: 'خط العرض', type: 'number', step: 'any' },
        { name: 'lng', label: 'خط الطول', type: 'number', step: 'any' },
        { name: 'thumbnail_url', label: 'صورة مصغّرة (اختياري)', type: 'image', folder: 'checkpoints', wide: true },
        ...(fieldDefs.length ? [{ type: 'heading', label: 'الحقول' }, ...fieldDefs] : []),
      ];
    }

    function renderEditor() {
      const m = model();
      const existing = selectedId && selectedId !== 'new' ? m.checkpointById.get(selectedId) : null;
      if (map) setSelectedCheckpoint(map, existing?.id ?? null);
      if (!selectedId) {
        form = null;
        setPin(NaN, NaN);
        placing = false;
        setHint('');
        editorEl.innerHTML = '<p class="muted editor-empty">اختر حاجزًا من القائمة أو من الخريطة لتعديله.</p>';
        return;
      }
      const isNew = selectedId === 'new';
      editorEl.innerHTML = `
        <h2>${isNew ? 'حاجز جديد' : 'تعديل الحاجز'}</h2>
        <form class="form" novalidate>
          <div class="form-fields"></div>
          <div class="form-actions">
            <button type="submit" class="btn btn-primary">حفظ</button>
            ${isNew ? '' : '<button type="button" class="btn" data-move>نقل بالنقر على الخريطة</button><button type="button" class="btn btn-danger" data-delete>حذف</button>'}
            <button type="button" class="btn btn-quiet" data-cancel>إلغاء</button>
          </div>
        </form>`;
      const values = existing
        ? { ...existing, ...Object.fromEntries(Object.entries(existing.fields ?? {}).map(([k, v]) => [`field:${k}`, v])) }
        : { name: '', category_id: m.categories[0]?.id ?? '', description: '', lat: '', lng: '', thumbnail_url: '' };
      form = renderForm(editorEl.querySelector('.form-fields'), defs(), values, {
        onChange: (v, name) => {
          if (name === 'lat' || name === 'lng') setPin(v.lng, v.lat);
        },
        upload: (file, def) => ctx.upload(file, def.folder),
      });
      placing = isNew;
      setHint(isNew ? 'انقر على الخريطة في موقع الحاجز.' : '');
      if (existing) {
        setPin(Number(existing.lng), Number(existing.lat));
        map?.easeTo({ center: [Number(existing.lng), Number(existing.lat)], zoom: Math.max(map.getZoom(), 12), duration: 500 });
      } else setPin(NaN, NaN);

      const formEl = editorEl.querySelector('form');
      formEl.addEventListener('submit', async (e) => {
        e.preventDefault();
        const v = form.getValues();
        if (!v.name) return toast('اكتب اسم الحاجز.', 'error');
        if (!isValidLngLat(v.lng, v.lat)) return toast('حدّد موقع الحاجز بالنقر على الخريطة.', 'error');
        const fields = {};
        for (const f of model().fields) {
          const val = v[`field:${f.id}`];
          if (val !== '' && val !== null && val !== undefined) fields[f.id] = val;
        }
        const row = {
          name: v.name,
          category_id: v.category_id || null,
          description: v.description,
          lat: v.lat,
          lng: v.lng,
          thumbnail_url: v.thumbnail_url || null,
          fields,
        };
        const saved = await busy(formEl.querySelector('[type=submit]'), () => ctx.save('checkpoints', row, isNew ? null : selectedId));
        if (!saved) return;
        toast('تم الحفظ');
        selectedId = saved.id;
        afterChange();
      });
      formEl.querySelector('[data-cancel]').addEventListener('click', () => {
        selectedId = null;
        afterChange();
      });
      formEl.querySelector('[data-move]')?.addEventListener('click', () => {
        placing = true;
        setHint('انقر على الموقع الجديد للحاجز.');
      });
      formEl.querySelector('[data-delete]')?.addEventListener('click', async (e) => {
        const posts = (m.postsByCheckpoint.get(existing.id) ?? []).length;
        const extra = posts ? `\nستُحذف معه ${formatNumber(posts)} منشورات مرتبطة به.` : '';
        if (!confirmDelete(`«${existing.name}»${extra}`)) return;
        const ok = await busy(e.currentTarget, async () => (await ctx.remove('checkpoints', existing.id), true));
        if (!ok) return;
        toast('تم الحذف');
        selectedId = null;
        afterChange();
      });
    }

    function afterChange() {
      if (map) refreshOverlayData(map, model());
      renderList();
      renderEditor();
    }

    function select(id) {
      selectedId = id;
      renderList();
      renderEditor();
    }

    // ----- import dialog -----
    const dialog = root.querySelector('.import-dialog');
    function openImport() {
      const m = model();
      let pending = null;
      dialog.innerHTML = `
        <form method="dialog" class="dialog-inner">
          <h2>استيراد حواجز</h2>
          <p>ملف <b>CSV</b> (من Excel: «حفظ باسم» ← CSV UTF-8) أو <b>GeoJSON</b>.</p>
          <p class="muted">أعمدة CSV: <code>name</code> أو «الاسم»، <code>lat</code> أو «خط العرض»، <code>lng</code> أو «خط الطول». واختياريًا: <code>category</code> أو «الفئة» (بنفس اسم الفئة في مفتاح الخريطة)، و<code>description</code> أو «الوصف».</p>
          <input type="file" accept=".csv,.geojson,.json,text/csv,application/geo+json,application/json">
          <label class="field-label">فئة الحواجز التي لا فئة لها أو فئتها غير معروفة
            <select data-default>${[{ id: '', name: '— بلا فئة —' }, ...m.categories].map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select>
          </label>
          <div class="import-preview"></div>
          <div class="form-actions">
            <button type="button" class="btn btn-primary" data-go disabled>استيراد</button>
            <button value="cancel" class="btn btn-quiet">إغلاق</button>
          </div>
        </form>`;
      const previewEl = dialog.querySelector('.import-preview');
      const go = dialog.querySelector('[data-go]');
      let records = [];
      const preview = () => {
        pending = toCheckpointRows(records, m.categories, dialog.querySelector('[data-default]').value || null);
        const { rows, skipped, unmatched } = pending;
        previewEl.innerHTML = `
          <p><b>${formatNumber(rows.length)}</b> حاجزًا جاهزًا للاستيراد.</p>
          ${skipped.length ? `<p class="warn">سيُتجاهل ${formatNumber(skipped.length)} سطرًا: ${skipped.slice(0, 6).map((s) => `سطر ${formatNumber(s.line)} (${esc(s.reason)})`).join('، ')}${skipped.length > 6 ? '…' : ''}</p>` : ''}
          ${unmatched.length ? `<p class="warn">فئات غير موجودة في المفتاح (ستأخذ الفئة المختارة أعلاه): ${unmatched.map(esc).join('، ')}</p>` : ''}`;
        go.disabled = !rows.length;
      };
      dialog.querySelector('input[type=file]').addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
          records = recordsFromText(await file.text(), file.name);
          preview();
        } catch (err) {
          previewEl.innerHTML = `<p class="warn">تعذّرت قراءة الملف: ${esc(err.message)}</p>`;
          go.disabled = true;
        }
      });
      dialog.querySelector('[data-default]').addEventListener('change', () => records.length && preview());
      go.addEventListener('click', async () => {
        const saved = await busy(go, () => ctx.saveMany('checkpoints', pending.rows));
        if (!saved) return;
        toast(`استُورد ${formatNumber(saved.length)} حاجزًا`);
        dialog.close();
        afterChange();
      });
      dialog.showModal();
    }

    // ----- events -----
    root.querySelector('[data-add]').addEventListener('click', () => select('new'));
    root.querySelector('[data-import]').addEventListener('click', openImport);
    root.querySelector('.search').addEventListener('input', (e) => {
      query = e.target.value;
      renderList();
    });
    itemsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.item');
      if (btn) select(btn.dataset.id);
    });

    renderList();
    renderEditor();

    createAdminMap(root.querySelector('.admin-map'), ctx).then((m) => {
      map = m;
      map.on('click', (e) => {
        if (placing && form) {
          form.setValue('lng', Number(e.lngLat.lng.toFixed(6)));
          form.setValue('lat', Number(e.lngLat.lat.toFixed(6)));
          setPin(e.lngLat.lng, e.lngLat.lat);
          placing = false;
          setHint('');
          return;
        }
        const hit = map.queryRenderedFeatures(e.point, { layers: ['ov-cp'] })[0];
        if (hit) select(hit.properties.id);
      });
      map.on('mouseenter', 'ov-cp', () => (map.getCanvas().style.cursor = 'pointer'));
      map.on('mouseleave', 'ov-cp', () => (map.getCanvas().style.cursor = ''));
      // The form may already be open: show its pin and selection without resetting it.
      if (form) {
        const v = form.getValues();
        setPin(v.lng, v.lat);
      }
      if (selectedId && selectedId !== 'new') setSelectedCheckpoint(map, selectedId);
    });

    return () => map?.remove();
  },
};
