// A generic "list on one side, form on the other" editor used by the simpler admin sections.

import { busy, confirmDelete, esc, renderForm, toast } from './ui.js';

/**
 * cfg: {
 *   table, title, intro, singular (e.g. 'وسمًا'), addLabel,
 *   rows(ctx) → rows to list,  group?(row, ctx) → group heading,
 *   label(row, ctx) → html,  sub?(row, ctx) → html,
 *   defs(ctx) → field definitions,  defaults(ctx) → values for a new row,
 *   toRow?(values, ctx, existing) → row to save (default: values),
 *   validate?(values, ctx) → error message or '',
 *   preview?(values, ctx) → html,  afterRender?(formEl, form, ctx),
 *   deleteWarning?(row, ctx) → extra sentence about what else the delete affects,
 * }
 */
export function crudView(cfg) {
  return {
    title: cfg.title,
    render(root, ctx) {
      let selectedId = null;
      let form = null;

      root.innerHTML = `
        <header class="view-head">
          <h1>${esc(cfg.title)}</h1>
          ${cfg.intro ? `<p>${cfg.intro}</p>` : ''}
        </header>
        <div class="crud">
          <aside class="crud-list">
            <button type="button" class="btn btn-primary crud-add">＋ ${esc(cfg.addLabel ?? 'إضافة')}</button>
            <div class="crud-items"></div>
          </aside>
          <section class="crud-editor card"></section>
        </div>`;

      const itemsEl = root.querySelector('.crud-items');
      const editorEl = root.querySelector('.crud-editor');

      function renderList() {
        const rows = cfg.rows(ctx);
        if (!rows.length) {
          itemsEl.innerHTML = `<p class="muted">${cfg.emptyText ?? 'لا توجد عناصر بعد.'}</p>`;
          return;
        }
        const groups = new Map();
        for (const row of rows) {
          const g = cfg.group ? cfg.group(row, ctx) : '';
          if (!groups.has(g)) groups.set(g, []);
          groups.get(g).push(row);
        }
        const itemHtml = (row) => `<li><button type="button" class="item${row.id === selectedId ? ' is-active' : ''}" data-id="${esc(row.id)}">
            <span class="item-label">${cfg.label(row, ctx)}</span>${cfg.sub ? `<span class="item-sub">${cfg.sub(row, ctx) ?? ''}</span>` : ''}</button></li>`;
        itemsEl.innerHTML = [...groups]
          .map(([g, list]) => `${g ? `<h3 class="list-group">${esc(g)}</h3>` : ''}<ul class="item-list">${list.map(itemHtml).join('')}</ul>`)
          .join('');
      }

      function renderEditor() {
        const existing = selectedId ? cfg.rows(ctx).find((r) => r.id === selectedId) : null;
        if (selectedId === null) {
          editorEl.innerHTML = `<p class="muted editor-empty">اختر عنصرًا من القائمة لتعديله، أو اضغط «${esc(cfg.addLabel ?? 'إضافة')}».</p>`;
          return;
        }
        const isNew = selectedId === 'new';
        editorEl.innerHTML = `
          <h2>${isNew ? `${esc(cfg.addLabel ?? 'إضافة')}` : 'تعديل'}</h2>
          <form class="form" novalidate>
            <div class="form-fields"></div>
            ${cfg.preview ? '<div class="preview"></div>' : ''}
            <div class="form-actions">
              <button type="submit" class="btn btn-primary">حفظ</button>
              ${isNew ? '' : '<button type="button" class="btn btn-danger" data-delete>حذف</button>'}
              <button type="button" class="btn btn-quiet" data-cancel>إلغاء</button>
            </div>
          </form>`;
        const formEl = editorEl.querySelector('form');
        const fieldsEl = editorEl.querySelector('.form-fields');
        const previewEl = editorEl.querySelector('.preview');
        const values = existing ? { ...existing } : cfg.defaults(ctx);
        const updatePreview = (vals) => {
          if (previewEl) previewEl.innerHTML = cfg.preview(vals, ctx);
          cfg.onValues?.(fieldsEl, vals, ctx);
        };
        form = renderForm(fieldsEl, cfg.defs(ctx, values), values, {
          onChange: updatePreview,
          upload: (file, def) => ctx.upload(file, def.folder ?? cfg.table),
        });
        updatePreview(form.getValues());

        formEl.addEventListener('submit', async (e) => {
          e.preventDefault();
          const vals = form.getValues();
          const error = cfg.validate?.(vals, ctx);
          if (error) {
            toast(error, 'error');
            return;
          }
          const row = cfg.toRow ? cfg.toRow(vals, ctx, existing) : vals;
          const saved = await busy(formEl.querySelector('[type=submit]'), () => ctx.save(cfg.table, row, isNew ? null : selectedId));
          if (!saved) return;
          selectedId = saved.id;
          toast('تم الحفظ');
          renderList();
          renderEditor();
        });
        formEl.querySelector('[data-cancel]').addEventListener('click', () => {
          selectedId = null;
          renderList();
          renderEditor();
        });
        formEl.querySelector('[data-delete]')?.addEventListener('click', async (e) => {
          const extra = cfg.deleteWarning?.(existing, ctx);
          if (!confirmDelete(`«${existing.name ?? existing.label ?? 'هذا العنصر'}»${extra ? `\n${extra}` : ''}`)) return;
          const ok = await busy(e.currentTarget, async () => {
            await ctx.remove(cfg.table, existing.id);
            return true;
          });
          if (!ok) return;
          toast('تم الحذف');
          selectedId = null;
          renderList();
          renderEditor();
        });
      }

      root.querySelector('.crud-add').addEventListener('click', () => {
        selectedId = 'new';
        renderList();
        renderEditor();
        editorEl.querySelector('input, textarea, select')?.focus();
      });
      itemsEl.addEventListener('click', (e) => {
        const btn = e.target.closest('.item');
        if (!btn) return;
        selectedId = btn.dataset.id;
        renderList();
        renderEditor();
      });

      renderList();
      renderEditor();
    },
  };
}
