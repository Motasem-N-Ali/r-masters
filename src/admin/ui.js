// Small UI toolkit for the admin: forms built from field definitions, toasts, helpers.

import { escapeHtml } from '../shared/format.js';
import { SYMBOLS, symbolSvg } from '../shared/symbols.js';

export const esc = escapeHtml;

export function toast(message, kind = 'ok') {
  let host = document.getElementById('toasts');
  if (!host) {
    host = document.createElement('div');
    host.id = 'toasts';
    host.setAttribute('role', 'status');
    document.body.append(host);
  }
  const el = document.createElement('div');
  el.className = `toast toast-${kind}`;
  el.textContent = message;
  host.append(el);
  setTimeout(() => el.classList.add('is-leaving'), kind === 'error' ? 6000 : 2600);
  setTimeout(() => el.remove(), kind === 'error' ? 6600 : 3200);
}

/** Runs an async action with a busy button and error toast. Returns the action's result or undefined. */
export async function busy(button, action) {
  const label = button?.innerHTML;
  if (button) {
    button.disabled = true;
    button.innerHTML = 'جارٍ…';
  }
  try {
    return await action();
  } catch (err) {
    console.error(err);
    toast(err.message || String(err), 'error');
    return undefined;
  } finally {
    if (button) {
      button.disabled = false;
      button.innerHTML = label;
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Forms
//
// A field definition: { name, label, type, help, options:[{value,label}], placeholder, rows,
//   step, min, max, required, showIf: (values) => bool, wide: bool }
// Types: text, textarea, number, date, url, email, password, color, checkbox, select, range,
//        symbol (built-in symbol picker), image (upload → URL), file-svg (upload SVG → URL).

function fieldHtml(def, value, id) {
  const attrs = `id="${id}" name="${esc(def.name)}"${def.required ? ' required' : ''}${def.placeholder ? ` placeholder="${esc(def.placeholder)}"` : ''}`;
  const v = value ?? '';
  switch (def.type) {
    case 'textarea':
      return `<textarea ${attrs} rows="${def.rows ?? 4}" dir="auto">${esc(v)}</textarea>`;
    case 'number':
      return `<input type="number" ${attrs} value="${esc(v)}" step="${def.step ?? 'any'}"${def.min !== undefined ? ` min="${def.min}"` : ''}${def.max !== undefined ? ` max="${def.max}"` : ''}>`;
    case 'range':
      return `<div class="range-row"><input type="range" ${attrs} value="${esc(v)}" step="${def.step ?? 0.1}" min="${def.min ?? 0}" max="${def.max ?? 1}"><output>${esc(v)}</output></div>`;
    case 'checkbox':
      return `<label class="check"><input type="checkbox" ${attrs}${value ? ' checked' : ''}> <span>${esc(def.checkLabel ?? def.label)}</span></label>`;
    case 'select':
      return `<select ${attrs}>${(def.options ?? [])
        .map((o) => `<option value="${esc(o.value)}"${String(o.value) === String(v) ? ' selected' : ''}>${esc(o.label)}</option>`)
        .join('')}</select>`;
    case 'color':
      return `<div class="color-row"><input type="color" ${attrs} value="${esc(v || '#8c1c13')}"><code>${esc(v || '#8c1c13')}</code></div>`;
    case 'symbol':
      return `<div class="symbol-grid" role="radiogroup" aria-label="${esc(def.label)}">${[...SYMBOLS.map((s) => ({ key: s.key, name: s.name })), { key: 'custom', name: 'رمز مرفوع (SVG/PNG)' }]
        .map(
          (s) => `<label class="symbol-opt" title="${esc(s.name)}"><input type="radio" name="${esc(def.name)}" value="${s.key}"${s.key === (v || 'circle') ? ' checked' : ''}><span class="symbol-swatch" data-symbol="${s.key}">${s.key === 'custom' ? '⬆' : symbolSvg(s.key, def.color ?? '#1f1d1a')}</span></label>`,
        )
        .join('')}</div>`;
    case 'image':
    case 'file-svg':
      return `<div class="upload" data-name="${esc(def.name)}">
        <input type="hidden" name="${esc(def.name)}" value="${esc(v)}">
        <div class="upload-preview">${v ? `<img src="${esc(v)}" alt="">` : '<span class="muted">لا يوجد</span>'}</div>
        <label class="btn btn-sm">اختيار ملف<input type="file" accept="${def.type === 'image' ? 'image/*' : 'image/svg+xml,image/png'}" hidden></label>
        <button type="button" class="btn btn-sm btn-quiet" data-clear-upload${v ? '' : ' hidden'}>إزالة</button>
      </div>`;
    default:
      return `<input type="${def.type ?? 'text'}" ${attrs} value="${esc(v)}"${def.type === 'url' ? ' dir="ltr"' : ' dir="auto"'}>`;
  }
}

/**
 * Renders a form into `container`. Returns { getValues, setValue, refresh }.
 * `onChange(values, name)` fires on every input. `upload(file, def)` must return a URL.
 */
export function renderForm(container, defs, values = {}, { onChange, upload } = {}) {
  const uid = Math.random().toString(36).slice(2, 7);
  container.innerHTML = defs
    .map((def, i) => {
      if (def.type === 'heading') return `<h3 class="form-heading" data-field="${i}">${esc(def.label)}</h3>`;
      const id = `f-${uid}-${i}`;
      const label = def.type === 'checkbox' ? '' : `<label class="field-label" for="${id}">${esc(def.label)}${def.required ? ' <span class="req">*</span>' : ''}</label>`;
      return `<div class="field${def.wide ? ' field-wide' : ''}" data-field="${i}">${label}${fieldHtml(def, values[def.name], id)}${def.help ? `<p class="field-help">${def.help}</p>` : ''}</div>`;
    })
    .join('');

  function getValues() {
    const out = {};
    for (const def of defs) {
      if (!def.name) continue;
      if (def.type === 'checkbox') out[def.name] = container.querySelector(`[name="${def.name}"]`)?.checked ?? false;
      else if (def.type === 'symbol') out[def.name] = container.querySelector(`[name="${def.name}"]:checked`)?.value ?? 'circle';
      else if (def.type === 'number' || def.type === 'range') {
        const raw = container.querySelector(`[name="${def.name}"]`)?.value ?? '';
        out[def.name] = raw === '' ? null : Number(raw);
      } else out[def.name] = (container.querySelector(`[name="${def.name}"]`)?.value ?? '').trim();
    }
    return out;
  }

  function refresh() {
    const vals = getValues();
    defs.forEach((def, i) => {
      if (def.showIf) container.querySelector(`[data-field="${i}"]`).hidden = !def.showIf(vals);
    });
    return vals;
  }

  function setValue(name, value) {
    const el = container.querySelector(`[name="${name}"]`);
    if (!el) return;
    if (el.type === 'checkbox') el.checked = Boolean(value);
    else el.value = value ?? '';
    refresh();
  }

  container.addEventListener('input', (e) => {
    if (e.target.type === 'color') e.target.nextElementSibling.textContent = e.target.value;
    if (e.target.type === 'range') e.target.nextElementSibling.textContent = e.target.value;
    if (e.target.type === 'file') return;
    onChange?.(refresh(), e.target.name);
  });
  container.addEventListener('change', async (e) => {
    if (e.target.type === 'radio') onChange?.(refresh(), e.target.name);
    if (e.target.type !== 'file' || !e.target.files[0]) return;
    const box = e.target.closest('.upload');
    const def = defs.find((d) => d.name === box.dataset.name);
    const url = await busy(null, () => upload(e.target.files[0], def));
    e.target.value = '';
    if (!url) return;
    box.querySelector('input[type=hidden]').value = url;
    box.querySelector('.upload-preview').innerHTML = `<img src="${esc(url)}" alt="">`;
    box.querySelector('[data-clear-upload]').hidden = false;
    onChange?.(refresh(), def.name);
  });
  container.addEventListener('click', (e) => {
    const clear = e.target.closest('[data-clear-upload]');
    if (!clear) return;
    const box = clear.closest('.upload');
    box.querySelector('input[type=hidden]').value = '';
    box.querySelector('.upload-preview').innerHTML = '<span class="muted">لا يوجد</span>';
    clear.hidden = true;
    onChange?.(refresh(), box.dataset.name);
  });

  refresh();
  return { getValues, setValue, refresh };
}

/** Recolors the built-in symbol swatches inside a rendered symbol field. */
export function recolorSymbolGrid(container, color) {
  for (const el of container.querySelectorAll('.symbol-swatch[data-symbol]')) {
    if (el.dataset.symbol !== 'custom') el.innerHTML = symbolSvg(el.dataset.symbol, color);
  }
}

export function confirmDelete(what) {
  return window.confirm(`هل تريد حذف ${what}؟ لا يمكن التراجع عن الحذف.`);
}
