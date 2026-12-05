// The custom legend: explains every symbol, color and line style, and toggles each on/off.

import { escapeHtml } from '../shared/format.js';
import { swatchHtml } from '../shared/symbols.js';

const SECTIONS = [
  { title: 'الحواجز', match: (i) => i.kind === 'checkpoint' },
  { title: 'وسائل التنقّل في المقابلات', match: (i) => i.kind === 'travel_mode' },
  { title: 'طبقات سياقية', match: (i) => i.kind.startsWith('context_') },
];

/**
 * @param {HTMLElement} root  the legend box
 * @param {HTMLButtonElement} toggle  the "مفتاح الخريطة" button
 * @param {{ getModel, isHidden, onToggleItem, onShowAll }} hooks
 */
export function createLegend(root, toggle, hooks) {
  function render() {
    const model = hooks.getModel();
    const sections = SECTIONS.map((s) => ({ ...s, items: model.legend.filter(s.match) })).filter((s) => s.items.length);
    const anyHidden = model.legend.some((i) => hooks.isHidden(i.id));
    root.innerHTML = `
      <header class="legend-head">
        <h2 id="legend-title">مفتاح الخريطة</h2>
        <button type="button" class="icon-btn" data-action="close" aria-label="إغلاق المفتاح">×</button>
      </header>
      ${
        sections.length
          ? `<p class="legend-hint">انقر على أي عنصر لإظهاره أو إخفائه على الخريطة.</p>
        ${sections
          .map(
            (s) => `
          <h3>${s.title}</h3>
          <ul class="legend-list">${s.items
            .map(
              (i) => `
            <li><button type="button" class="legend-item" data-action="toggle" data-id="${escapeHtml(i.id)}" aria-pressed="${!hooks.isHidden(i.id)}">
              <span class="legend-swatch">${swatchHtml(i)}</span>
              <span class="legend-text"><span class="legend-name">${escapeHtml(i.name)}</span>${
                i.description ? `<small>${escapeHtml(i.description)}</small>` : ''
              }</span>
              <span class="legend-state" aria-hidden="true">${hooks.isHidden(i.id) ? 'مخفي' : ''}</span>
            </button></li>`,
            )
            .join('')}</ul>`,
          )
          .join('')}
        ${anyHidden ? `<button type="button" class="btn btn-sm" data-action="show-all">إظهار الكل</button>` : ''}`
          : '<p class="legend-hint">لم تُضف عناصر للمفتاح بعد.</p>'
      }`;
  }

  function setOpen(open) {
    root.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    if (open) render();
  }

  toggle.addEventListener('click', () => setOpen(root.hidden));
  root.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    if (el.dataset.action === 'close') setOpen(false);
    else if (el.dataset.action === 'toggle') hooks.onToggleItem(el.dataset.id);
    else if (el.dataset.action === 'show-all') hooks.onShowAll();
    if (!root.hidden) render();
  });

  return { render: () => !root.hidden && render(), setOpen, isOpen: () => !root.hidden };
}
