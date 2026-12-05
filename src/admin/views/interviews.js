// Interviews: details, text, subject tags, YouTube links, and the journey drawn on the map as
// routes made of segments (each with a travel mode). Checkpoints near the drawn route are
// linked automatically; the author can untick or add others.

import { formatNumber, uuid } from '../../shared/format.js';
import { boundsOfCoords, checkpointsNearRoutes, coordsOf, routeFeatures, sortAlongJourney } from '../../shared/geo.js';
import { swatchHtml } from '../../shared/symbols.js';
import { createAdminMap } from '../adminmap.js';
import { addDrawFeatures, createDraw, geometryOf, toDrawFeature } from '../draw.js';
import { busy, confirmDelete, esc, renderForm, toast } from '../ui.js';

const UNSAVED = 'لديك تغييرات غير محفوظة في هذه المقابلة. هل تريد تجاهلها؟';

function newDraft() {
  return { tag_ids: [], youtube_links: [], routes: [{ id: uuid(), from: '', to: '', date: '', features: [] }], checkpoint_ids: [] };
}

function draftFrom(iv) {
  const d = structuredClone({ tag_ids: iv.tag_ids, youtube_links: iv.youtube_links, routes: iv.routes, checkpoint_ids: iv.checkpoint_ids });
  for (const r of d.routes) {
    r.id ||= uuid();
    for (const f of r.features ?? []) f.id ||= uuid();
    r.features ??= [];
  }
  return d;
}

export const interviewsView = {
  title: 'المقابلات',
  render(root, ctx) {
    let selectedId = null; // id | 'new' | null
    let draft = null;
    let unlinked = new Set();
    let basicForm = null;
    let map = null;
    let draw = null;
    let pendingDraw = null; // { routeId, modeId } while drawing a new segment
    let dirty = false;
    let query = '';

    root.innerHTML = `
      <header class="view-head">
        <h1>المقابلات</h1>
        <p>لكل مقابلة: بياناتها ونصّها، ثم ارسم رحلة الراوي على الخريطة مقطعًا مقطعًا، واختر وسيلة التنقّل لكل مقطع (سيارة، طريق ترابي، مشيًا…). تُربط الحواجز القريبة من الطريق تلقائيًا.</p>
      </header>
      <div class="map-layout">
        <aside class="crud-list">
          <div class="btn-row"><button type="button" class="btn btn-primary" data-add>＋ مقابلة جديدة</button></div>
          <input type="search" class="search" placeholder="بحث بالرقم أو الموضوع أو الراوي…" aria-label="بحث في المقابلات">
          <div class="crud-items"></div>
        </aside>
        <section class="card map-editor"></section>
        <div class="admin-map-wrap"><div class="admin-map"></div><div class="map-hint" hidden></div></div>
      </div>`;

    const itemsEl = root.querySelector('.crud-items');
    const editorEl = root.querySelector('.map-editor');
    const hintEl = root.querySelector('.map-hint');
    const model = () => ctx.model();

    function setDirty(value) {
      dirty = value;
      ctx.setDirty(value);
    }

    function setHint(html) {
      hintEl.hidden = !html;
      hintEl.innerHTML = html ?? '';
    }

    // ---------- list ----------
    function renderList() {
      const m = model();
      const q = query.trim();
      const rows = q ? m.interviews.filter((i) => [i.number, i.title, i.narrator].some((x) => String(x ?? '').includes(q))) : m.interviews;
      itemsEl.innerHTML = rows.length
        ? `<ul class="item-list">${rows
            .map(
              (i) => `<li><button type="button" class="item${i.id === selectedId ? ' is-active' : ''}" data-id="${esc(i.id)}">
              <span class="item-label">مقابلة رقم (${esc(i.number || '—')})</span>
              <span class="item-sub">${esc(i.title || '')}${i.narrator ? ` · ${esc(i.narrator)}` : ''}</span></button></li>`,
            )
            .join('')}</ul>`
        : `<p class="muted">${q ? 'لا نتائج.' : 'لا توجد مقابلات بعد.'}</p>`;
    }

    // ---------- map drawing ----------
    function colorFor(feature) {
      return model().legendById.get(feature.properties?.modeId)?.color ?? '#8c1c13';
    }

    function loadDraftIntoDraw() {
      if (!draw) return;
      cancelDrawing();
      draw.clear();
      if (!draft) return;
      const features = draft.routes.flatMap((r) => r.features.map((f) => toDrawFeature(f.geometry, { routeId: r.id, modeId: f.properties?.mode_id ?? '' }, f.id)));
      addDrawFeatures(draw, features);
    }

    function fitDraft() {
      if (!map || !draft) return;
      const coords = routeFeatures(draft.routes).flatMap((f) => coordsOf(f.geometry));
      const bounds = boundsOfCoords(coords);
      if (bounds) map.fitBounds(bounds, { padding: 60, maxZoom: 15, duration: 600 });
    }

    function findFeature(id) {
      for (const r of draft?.routes ?? []) {
        const f = r.features.find((x) => x.id === id);
        if (f) return { route: r, feature: f };
      }
      return null;
    }

    function cancelDrawing() {
      pendingDraw = null;
      if (draw && draw.getMode() !== 'static') draw.setMode('static');
      setHint('');
    }

    function onDrawFinish(id, context) {
      if (!draft) return;
      if (context.action === 'draw' && pendingDraw && context.mode === 'linestring') {
        const route = draft.routes.find((r) => r.id === pendingDraw.routeId);
        draw.updateFeatureProperties(id, { routeId: pendingDraw.routeId, modeId: pendingDraw.modeId });
        route?.features.push({ type: 'Feature', id, geometry: geometryOf(draw, id), properties: { mode_id: pendingDraw.modeId } });
        cancelDrawing();
        setDirty(true);
        renderRoutes();
        autoLink();
        return;
      }
      syncGeometry([id]);
    }

    function syncGeometry(ids) {
      let changed = false;
      for (const id of ids) {
        const hit = findFeature(id);
        const geometry = hit && geometryOf(draw, id);
        if (hit && geometry) {
          hit.feature.geometry = geometry;
          changed = true;
        }
      }
      if (changed) {
        setDirty(true);
        autoLink();
      }
    }

    // ---------- editor ----------
    function select(id) {
      if (dirty && !window.confirm(UNSAVED)) return;
      setDirty(false);
      selectedId = id;
      unlinked = new Set();
      const existing = id && id !== 'new' ? model().interviewById.get(id) : null;
      draft = id === 'new' ? newDraft() : existing ? draftFrom(existing) : null;
      renderList();
      renderEditor();
      loadDraftIntoDraw();
      fitDraft();
    }

    function modeOptions(selected) {
      return model()
        .travelModes.map((m) => `<option value="${esc(m.id)}"${m.id === selected ? ' selected' : ''}>${esc(m.name)}</option>`)
        .join('');
    }

    function renderTags() {
      const m = model();
      const el = editorEl.querySelector('.tag-picks');
      el.innerHTML = m.tags.length
        ? m.tags
            .map(
              (t) => `<label class="tag-pick"><input type="checkbox" value="${esc(t.id)}"${draft.tag_ids.includes(t.id) ? ' checked' : ''}>
              <span class="chip"><span class="chip-dot" style="background:${esc(t.color)}"></span>${esc(t.name)}</span></label>`,
            )
            .join('')
        : '<p class="muted">لا توجد مواضيع بعد. أضفها من «مواضيع المقابلات».</p>';
    }

    function renderLinks() {
      const el = editorEl.querySelector('.yt-rows');
      el.innerHTML = draft.youtube_links
        .map(
          (l, i) => `<div class="yt-row" data-i="${i}">
            <input type="text" data-yt="title" value="${esc(l.title ?? '')}" placeholder="عنوان الفيديو (اختياري)" dir="auto">
            <input type="url" data-yt="url" value="${esc(l.url ?? '')}" placeholder="https://www.youtube.com/watch?v=…" dir="ltr">
            <button type="button" class="icon-btn" data-remove-yt aria-label="حذف الرابط">×</button>
          </div>`,
        )
        .join('');
    }

    function renderRoutes() {
      const m = model();
      const el = editorEl.querySelector('.routes');
      if (!m.travelModes.length) {
        el.innerHTML = '<p class="warn">أضف وسائل التنقّل أولًا من «مفتاح الخريطة» (مثل: بالسيارة، مشيًا) ثم ارجع لرسم الرحلة.</p>';
        return;
      }
      el.innerHTML = draft.routes
        .map(
          (r, i) => `<div class="route" data-route="${esc(r.id)}">
          <div class="route-head"><strong>المسار ${formatNumber(i + 1)}</strong>
            <button type="button" class="btn btn-sm btn-quiet" data-remove-route>حذف المسار</button></div>
          <div class="route-fields">
            <label>من<input type="text" data-rf="from" value="${esc(r.from ?? '')}" placeholder="القرية / البلدة"></label>
            <label>إلى<input type="text" data-rf="to" value="${esc(r.to ?? '')}" placeholder="الوجهة"></label>
            <label>التاريخ<input type="date" data-rf="date" value="${esc(r.date ?? '')}"></label>
          </div>
          ${
            r.features.length
              ? `<ol class="segments">${r.features
                  .map(
                    (f, k) => `<li data-seg="${esc(f.id)}">
                <span class="seg-n">${formatNumber(k + 1)}</span>
                <span class="seg-swatch">${m.legendById.get(f.properties?.mode_id) ? swatchHtml(m.legendById.get(f.properties.mode_id)) : ''}</span>
                <select data-seg-mode aria-label="وسيلة التنقّل">${modeOptions(f.properties?.mode_id)}</select>
                <button type="button" class="btn btn-sm" data-edit-seg title="تعديل شكل المقطع على الخريطة">تعديل</button>
                <button type="button" class="btn btn-sm btn-quiet" data-del-seg>حذف</button>
              </li>`,
                  )
                  .join('')}</ol>`
              : '<p class="muted">لم يُرسم أي مقطع بعد.</p>'
          }
          <div class="draw-row">
            <select data-new-mode aria-label="وسيلة التنقّل للمقطع الجديد">${modeOptions(r.features.at(-1)?.properties?.mode_id ?? m.travelModes[0].id)}</select>
            <button type="button" class="btn btn-sm btn-primary" data-draw>＋ ارسم مقطعًا</button>
          </div>
        </div>`,
        )
        .join('');
    }

    function autoLink() {
      const near = checkpointsNearRoutes(model().checkpoints, draft.routes);
      for (const id of near) {
        if (!draft.checkpoint_ids.includes(id) && !unlinked.has(id)) draft.checkpoint_ids.push(id);
      }
      renderCheckpoints();
    }

    function renderCheckpoints() {
      const m = model();
      const near = new Set(checkpointsNearRoutes(m.checkpoints, draft.routes));
      const shown = [...new Set([...draft.checkpoint_ids, ...near])].filter((id) => m.checkpointById.has(id));
      const ordered = sortAlongJourney(shown, m.checkpointById, draft.routes);
      const others = m.checkpoints.filter((c) => !shown.includes(c.id));
      editorEl.querySelector('.cps').innerHTML = `
        ${
          ordered.length
            ? `<ul class="cp-picks">${ordered
                .map((id) => {
                  const c = m.checkpointById.get(id);
                  const cat = m.legendById.get(c.category_id);
                  return `<li><label><input type="checkbox" data-cp="${esc(id)}"${draft.checkpoint_ids.includes(id) ? ' checked' : ''}>
                    <span class="item-swatch">${cat ? swatchHtml(cat) : ''}</span>${esc(c.name)}</label>
                    ${near.has(id) ? '<span class="badge">قريب من الطريق</span>' : ''}</li>`;
                })
                .join('')}</ul>`
            : '<p class="muted">ارسم الطريق وسيُقترح كل حاجز يقع عليه.</p>'
        }
        ${
          others.length
            ? `<select data-add-cp aria-label="ربط حاجز آخر"><option value="">＋ ربط حاجز آخر…</option>${others
                .map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`)
                .join('')}</select>`
            : ''
        }`;
    }

    function renderEditor() {
      const m = model();
      const existing = selectedId && selectedId !== 'new' ? m.interviewById.get(selectedId) : null;
      if (!draft) {
        basicForm = null;
        editorEl.innerHTML = '<p class="muted editor-empty">اختر مقابلة من القائمة، أو اضغط «مقابلة جديدة».</p>';
        return;
      }
      const isNew = !existing;
      editorEl.innerHTML = `
        <h2>${isNew ? 'مقابلة جديدة' : `تعديل المقابلة رقم (${esc(existing.number || '—')})`}</h2>
        <form class="form" novalidate>
          <div class="form-fields iv-basic"></div>
          <fieldset class="block"><legend>المواضيع</legend><div class="tag-picks"></div></fieldset>
          <fieldset class="block"><legend>روابط يوتيوب (تُفتح في نافذة جديدة)</legend>
            <div class="yt-rows"></div>
            <button type="button" class="btn btn-sm" data-add-yt>＋ إضافة رابط</button>
          </fieldset>
          <fieldset class="block"><legend>الرحلة على الخريطة</legend>
            <div class="routes"></div>
            <button type="button" class="btn btn-sm" data-add-route>＋ إضافة مسار آخر</button>
            <p class="field-help">مسار = رحلة من مكان إلى آخر. للمقابلة التي تروي رحلتين (ذهاب وعودة، أو طريقين في يومين) أضف مسارًا ثانيًا.</p>
          </fieldset>
          <fieldset class="block"><legend>الحواجز التي تمرّ بها المقابلة</legend><div class="cps"></div></fieldset>
          <div class="form-actions sticky-actions">
            <button type="submit" class="btn btn-primary">حفظ</button>
            ${isNew ? '' : '<button type="button" class="btn btn-danger" data-delete>حذف</button>'}
            <button type="button" class="btn btn-quiet" data-cancel>إغلاق</button>
          </div>
        </form>`;
      basicForm = renderForm(
        editorEl.querySelector('.iv-basic'),
        [
          { name: 'number', label: 'رقم المقابلة', placeholder: 'مثل: 15' },
          { name: 'interview_date', label: 'تاريخ المقابلة', type: 'date' },
          { name: 'title', label: 'موضوعها', wide: true, placeholder: 'مثل: الانتظار ساعات على الحاجز' },
          { name: 'narrator', label: 'الراوي' },
          { name: 'researcher', label: 'الباحث' },
          { name: 'body', label: 'نص المقابلة', type: 'textarea', rows: 14, wide: true, help: 'اترك سطرًا فارغًا بين الفقرات.' },
        ],
        existing ?? { number: String(m.interviews.length + 1) },
        { onChange: () => setDirty(true) },
      );
      renderTags();
      renderLinks();
      renderRoutes();
      renderCheckpoints();
    }

    // ---------- editor events (delegated) ----------
    editorEl.addEventListener('input', (e) => {
      const t = e.target;
      if (!draft) return;
      if (t.dataset.rf) {
        const route = draft.routes.find((r) => r.id === t.closest('[data-route]').dataset.route);
        route[t.dataset.rf] = t.value;
        setDirty(true);
      } else if (t.dataset.yt) {
        draft.youtube_links[Number(t.closest('[data-i]').dataset.i)][t.dataset.yt] = t.value.trim();
        setDirty(true);
      }
    });

    editorEl.addEventListener('change', (e) => {
      const t = e.target;
      if (!draft) return;
      if (t.closest('.tag-picks')) {
        draft.tag_ids = [...editorEl.querySelectorAll('.tag-picks input:checked')].map((i) => i.value);
        setDirty(true);
      } else if (t.matches('[data-seg-mode]')) {
        const id = t.closest('[data-seg]').dataset.seg;
        const hit = findFeature(id);
        hit.feature.properties = { ...hit.feature.properties, mode_id: t.value };
        draw?.updateFeatureProperties(id, { modeId: t.value });
        setDirty(true);
        renderRoutes();
      } else if (t.matches('[data-cp]')) {
        const id = t.dataset.cp;
        if (t.checked) {
          unlinked.delete(id);
          if (!draft.checkpoint_ids.includes(id)) draft.checkpoint_ids.push(id);
        } else {
          unlinked.add(id);
          draft.checkpoint_ids = draft.checkpoint_ids.filter((x) => x !== id);
        }
        setDirty(true);
      } else if (t.matches('[data-add-cp]') && t.value) {
        unlinked.delete(t.value);
        draft.checkpoint_ids.push(t.value);
        setDirty(true);
        renderCheckpoints();
      }
    });

    editorEl.addEventListener('click', async (e) => {
      const t = e.target.closest('button');
      if (!t || !draft) return;
      const routeEl = t.closest('[data-route]');
      const route = routeEl && draft.routes.find((r) => r.id === routeEl.dataset.route);

      if (t.matches('[data-add-yt]')) {
        draft.youtube_links.push({ title: '', url: '' });
        renderLinks();
        editorEl.querySelector('.yt-row:last-child input')?.focus();
      } else if (t.matches('[data-remove-yt]')) {
        draft.youtube_links.splice(Number(t.closest('[data-i]').dataset.i), 1);
        setDirty(true);
        renderLinks();
      } else if (t.matches('[data-add-route]')) {
        draft.routes.push({ id: uuid(), from: '', to: '', date: '', features: [] });
        setDirty(true);
        renderRoutes();
      } else if (t.matches('[data-remove-route]')) {
        if (route.features.length && !window.confirm('حذف هذا المسار وكل مقاطعه المرسومة؟')) return;
        draw?.removeFeatures(route.features.map((f) => f.id).filter((id) => draw.getSnapshotFeature(id)));
        draft.routes = draft.routes.filter((r) => r !== route);
        setDirty(true);
        renderRoutes();
        autoLink();
      } else if (t.matches('[data-draw]')) {
        if (!draw) return toast('انتظر تحميل الخريطة.', 'error');
        pendingDraw = { routeId: route.id, modeId: routeEl.querySelector('[data-new-mode]').value };
        draw.setMode('linestring');
        setHint(
          'انقر على الخريطة لإضافة نقاط الطريق. للإنهاء: انقر على آخر نقطة مرة ثانية أو اضغط Enter. ابدأ من نهاية المقطع السابق ليتّصل به. <button type="button" class="btn btn-sm" data-cancel-draw>إلغاء الرسم</button>',
        );
      } else if (t.matches('[data-edit-seg]')) {
        const id = t.closest('[data-seg]').dataset.seg;
        if (!draw?.getSnapshotFeature(id)) return toast('لا يمكن تعديل شكل هذا المقطع.', 'error');
        cancelDrawing();
        draw.setMode('select');
        draw.selectFeature(id);
        const bounds = boundsOfCoords(coordsOf(findFeature(id).feature.geometry));
        if (bounds && map) map.fitBounds(bounds, { padding: 80, maxZoom: 16, duration: 500 });
        setHint('اسحب النقاط لتعديل الطريق، واسحب النقاط الصغيرة بينها لإضافة نقطة جديدة. انقر بالزر الأيمن على نقطة لحذفها. <button type="button" class="btn btn-sm" data-cancel-draw>تمّ</button>');
      } else if (t.matches('[data-del-seg]')) {
        const id = t.closest('[data-seg]').dataset.seg;
        if (draw?.getSnapshotFeature(id)) draw.removeFeatures([id]);
        for (const r of draft.routes) r.features = r.features.filter((f) => f.id !== id);
        setDirty(true);
        renderRoutes();
        autoLink();
      } else if (t.matches('[data-cancel]')) {
        select(null);
      } else if (t.matches('[data-delete]')) {
        const existing = model().interviewById.get(selectedId);
        if (!confirmDelete(`المقابلة رقم (${existing.number || '—'})`)) return;
        const ok = await busy(t, async () => (await ctx.remove('interviews', existing.id), true));
        if (!ok) return;
        toast('تم الحذف');
        setDirty(false);
        select(null);
      }
    });

    editorEl.addEventListener('submit', async (e) => {
      e.preventDefault();
      const m = model();
      const v = basicForm.getValues();
      if (!v.number && !v.title) return toast('اكتب رقم المقابلة أو موضوعها.', 'error');
      const existing = selectedId !== 'new' ? m.interviewById.get(selectedId) : null;
      const routes = draft.routes.map((r) => ({
        id: r.id,
        from: (r.from ?? '').trim(),
        to: (r.to ?? '').trim(),
        date: r.date || null,
        features: r.features.filter((f) => f.geometry).map((f) => ({ type: 'Feature', id: f.id, geometry: f.geometry, properties: { mode_id: f.properties?.mode_id ?? null } })),
      }));
      const row = {
        number: v.number,
        title: v.title,
        interview_date: v.interview_date || null,
        narrator: v.narrator,
        researcher: v.researcher,
        body: v.body,
        tag_ids: draft.tag_ids,
        youtube_links: draft.youtube_links.filter((l) => l.url),
        routes,
        checkpoint_ids: sortAlongJourney(
          draft.checkpoint_ids.filter((id) => m.checkpointById.has(id)),
          m.checkpointById,
          routes,
        ),
        media: existing?.media ?? [],
      };
      const saved = await busy(e.target.querySelector('[type=submit]'), () => ctx.save('interviews', row, existing ? existing.id : null));
      if (!saved) return;
      toast('تم الحفظ');
      setDirty(false);
      selectedId = saved.id;
      draft = draftFrom(model().interviewById.get(saved.id));
      renderList();
      renderEditor();
    });

    // ---------- page events ----------
    hintEl.addEventListener('click', (e) => {
      if (e.target.closest('[data-cancel-draw]')) {
        if (draw?.getMode() === 'select') draw.setMode('static');
        cancelDrawing();
      }
    });
    const onKey = (e) => {
      if (e.key === 'Escape' && (pendingDraw || draw?.getMode() === 'select')) cancelDrawing();
    };
    document.addEventListener('keydown', onKey);
    root.querySelector('[data-add]').addEventListener('click', () => select('new'));
    root.querySelector('.search').addEventListener('input', (e) => {
      query = e.target.value;
      renderList();
    });
    itemsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.item');
      if (btn && btn.dataset.id !== selectedId) select(btn.dataset.id);
    });

    renderList();
    renderEditor();

    createAdminMap(root.querySelector('.admin-map'), ctx).then((m) => {
      map = m;
      draw = createDraw(map, colorFor);
      draw.on('finish', onDrawFinish);
      draw.on('change', (ids, type) => {
        if (type === 'update' && !pendingDraw) syncGeometry(ids);
      });
      loadDraftIntoDraw();
      fitDraft();
    });

    return () => {
      document.removeEventListener('keydown', onKey);
      try {
        draw?.stop();
      } catch {
        /* map already gone */
      }
      map?.remove();
    };
  },
};
