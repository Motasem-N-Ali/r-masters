// The checkpoint side panel (slides in from the right) with three tabs:
// نظرة عامة (overview) / مقابلات (interviews passing this checkpoint) / وسائل التواصل (posts).

import { escapeHtml, formatDate, formatNumber, paragraphs, safeUrl } from '../shared/format.js';
import { swatchHtml } from '../shared/symbols.js';
import { platformOf } from '../shared/platforms.js';

const TABS = [
  { key: 'overview', label: 'نظرة عامة' },
  { key: 'interviews', label: 'مقابلات' },
  { key: 'social', label: 'وسائل التواصل' },
];

export function fieldValueText(field, value) {
  if (value === undefined || value === null || value === '') return '';
  const text = field.type === 'number' ? formatNumber(value) : String(value);
  return field.unit ? `${text} ${field.unit}` : text;
}

function tagChips(model, tagIds) {
  return tagIds
    .map((id) => model.tagById.get(id))
    .filter(Boolean)
    .map((t) => `<span class="chip"><span class="chip-dot" style="background:${escapeHtml(t.color)}"></span>${escapeHtml(t.name)}</span>`)
    .join('');
}

function routeSummary(iv) {
  return iv.routes
    .filter((r) => r.from || r.to)
    .map((r) => `${escapeHtml(r.from || '؟')} ← ${escapeHtml(r.to || '؟')}`)
    .join(' · ');
}

/**
 * @param {HTMLElement} root
 * @param {{ getModel, onClose, onShowInterview, onHideInterview, onOpenCheckpoint, onTabChange }} hooks
 */
export function createPanel(root, hooks) {
  let cpId = null;
  let tab = 'overview';
  let interviewId = null;

  const model = () => hooks.getModel();

  function overviewHtml(m, cp) {
    const fields = m.fields
      .map((f) => ({ f, text: fieldValueText(f, cp.fields?.[f.id]) }))
      .filter((x) => x.text)
      .map((x) => `<div class="fact"><dt>${escapeHtml(x.f.label)}</dt><dd>${escapeHtml(x.text)}</dd></div>`)
      .join('');
    const ivCount = (m.interviewsByCheckpoint.get(cp.id) ?? []).length;
    const postCount = (m.postsByCheckpoint.get(cp.id) ?? []).length;
    const thumb = safeUrl(cp.thumbnail_url) || (String(cp.thumbnail_url ?? '').startsWith('data:image/') ? cp.thumbnail_url : '');
    return `
      ${thumb ? `<img class="panel-photo" src="${escapeHtml(thumb)}" alt="">` : ''}
      ${cp.description ? `<div class="prose">${paragraphs(cp.description)}</div>` : ''}
      ${fields ? `<dl class="facts">${fields}</dl>` : ''}
      <div class="counts">
        <button type="button" class="count-card" data-action="tab" data-tab="interviews">
          <strong>${formatNumber(ivCount)}</strong><span>${ivCount === 1 ? 'مقابلة تمرّ بهذا الحاجز' : 'مقابلات تمرّ بهذا الحاجز'}</span>
        </button>
        <button type="button" class="count-card" data-action="tab" data-tab="social">
          <strong>${formatNumber(postCount)}</strong><span>منشورات على وسائل التواصل</span>
        </button>
      </div>
      <p class="coords">${formatNumber(Number(cp.lat).toFixed(5))}، ${formatNumber(Number(cp.lng).toFixed(5))}</p>`;
  }

  function interviewListHtml(m, cp) {
    const list = m.interviewsByCheckpoint.get(cp.id) ?? [];
    if (!list.length) return `<p class="empty">لا توجد مقابلات مرتبطة بهذا الحاجز بعد.</p>`;
    return `
      <p class="hint">اختر مقابلة لقراءتها ورسم رحلة الراوي على الخريطة.</p>
      <ul class="iv-list">${list
        .map(
          (iv) => `
        <li><button type="button" class="iv-item" data-action="open-iv" data-id="${escapeHtml(iv.id)}">
          <span class="iv-num">مقابلة رقم (${escapeHtml(iv.number || '—')})</span>
          ${iv.title ? `<span class="iv-title">${escapeHtml(iv.title)}</span>` : ''}
          ${routeSummary(iv) ? `<span class="iv-route">${routeSummary(iv)}</span>` : ''}
          <span class="iv-tags">${tagChips(m, iv.tag_ids)}</span>
        </button></li>`,
        )
        .join('')}</ul>`;
  }

  function interviewReaderHtml(m, cp, iv) {
    const modeIds = [...new Set(iv.routes.flatMap((r) => (r.features ?? []).map((f) => f.properties?.mode_id)))];
    const modes = modeIds.map((id) => m.legendById.get(id)).filter(Boolean);
    const routes = iv.routes
      .map((r) => `<li>${escapeHtml(r.from || '؟')} ← ${escapeHtml(r.to || '؟')}${r.date ? ` <span class="muted">(${escapeHtml(formatDate(r.date))})</span>` : ''}</li>`)
      .join('');
    const others = iv.checkpoint_ids
      .map((id) => m.checkpointById.get(id))
      .filter(Boolean)
      .map(
        (c) =>
          `<button type="button" class="chip chip-btn${c.id === cp.id ? ' is-current' : ''}" data-action="open-cp" data-id="${escapeHtml(c.id)}">${swatchHtml(m.legendById.get(c.category_id) ?? { kind: 'checkpoint', symbol: 'circle', color: '#6b6458' })}${escapeHtml(c.name)}</button>`,
      )
      .join('');
    const links = iv.youtube_links
      .map((l) => ({ ...l, href: safeUrl(l.url) }))
      .filter((l) => l.href)
      .map((l) => `<a class="btn btn-sm yt-link" href="${escapeHtml(l.href)}" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">▶</span> ${escapeHtml(l.title || 'مشاهدة على يوتيوب')} ↗</a>`)
      .join('');
    return `
      <button type="button" class="back-link" data-action="back">→ كل المقابلات</button>
      <article class="interview">
        <h3 class="iv-heading">مقابلة رقم (${escapeHtml(iv.number || '—')})</h3>
        <dl class="iv-meta">
          ${iv.title ? `<div><dt>موضوعها</dt><dd>${escapeHtml(iv.title)}</dd></div>` : ''}
          ${routes ? `<div><dt>الطريق</dt><dd><ul class="plain">${routes}</ul></dd></div>` : ''}
          ${iv.interview_date ? `<div><dt>التاريخ</dt><dd>${escapeHtml(formatDate(iv.interview_date))}</dd></div>` : ''}
          ${iv.narrator ? `<div><dt>الراوي</dt><dd>${escapeHtml(iv.narrator)}</dd></div>` : ''}
          ${iv.researcher ? `<div><dt>الباحث</dt><dd>${escapeHtml(iv.researcher)}</dd></div>` : ''}
        </dl>
        ${iv.tag_ids.length ? `<div class="iv-tags">${tagChips(m, iv.tag_ids)}</div>` : ''}
        ${
          modes.length
            ? `<div class="journey-key"><span class="journey-key-title">على الخريطة:</span>${modes
                .map((mode) => `<span class="journey-key-item">${swatchHtml(mode)} ${escapeHtml(mode.name)}</span>`)
                .join('')}</div>`
            : iv.routes.length
              ? ''
              : '<p class="hint">لم تُرسم رحلة هذه المقابلة بعد.</p>'
        }
        <div class="prose book">${paragraphs(iv.body) || '<p class="empty">لا يوجد نص لهذه المقابلة بعد.</p>'}</div>
        ${links ? `<div class="yt-links">${links}</div>` : ''}
        ${others ? `<div class="iv-cps"><h4>الحواجز على طريق هذه المقابلة</h4><div class="chip-row">${others}</div></div>` : ''}
      </article>`;
  }

  function socialHtml(m, cp) {
    const posts = m.postsByCheckpoint.get(cp.id) ?? [];
    if (!posts.length) return `<p class="empty">لا توجد منشورات عن هذا الحاجز بعد.</p>`;
    return `<ul class="posts">${posts
      .map((p) => {
        const platform = platformOf(p.platform);
        const href = safeUrl(p.url);
        return `<li class="post">
          <header class="post-head">
            <span class="platform" style="--pc:${platform.color}">${escapeHtml(platform.name)}</span>
            ${p.handle ? `<span class="post-handle" dir="auto">${escapeHtml(p.handle)}</span>` : ''}
            ${p.posted_at ? `<time class="post-date" datetime="${escapeHtml(p.posted_at)}">${escapeHtml(formatDate(p.posted_at))}</time>` : ''}
          </header>
          <div class="post-body" dir="auto">${paragraphs(p.body)}</div>
          ${href ? `<a class="post-link" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">فتح المنشور الأصلي ↗</a>` : ''}
        </li>`;
      })
      .join('')}</ul>`;
  }

  function render() {
    const m = model();
    const cp = m.checkpointById.get(cpId);
    if (!cp) {
      close();
      return;
    }
    const category = m.legendById.get(cp.category_id);
    const counts = {
      interviews: (m.interviewsByCheckpoint.get(cp.id) ?? []).length,
      social: (m.postsByCheckpoint.get(cp.id) ?? []).length,
    };
    const iv = interviewId ? m.interviewById.get(interviewId) : null;
    let body;
    if (tab === 'interviews') body = iv ? interviewReaderHtml(m, cp, iv) : interviewListHtml(m, cp);
    else if (tab === 'social') body = socialHtml(m, cp);
    else body = overviewHtml(m, cp);

    root.innerHTML = `
      <header class="panel-head">
        <button type="button" class="panel-close" data-action="close" aria-label="إغلاق">×</button>
        ${category ? `<div class="panel-kicker">${swatchHtml(category)}<span>${escapeHtml(category.name)}</span></div>` : ''}
        <h2 class="panel-title">${escapeHtml(cp.name)}</h2>
      </header>
      <nav class="tabs" role="tablist">
        ${TABS.map(
          (t) =>
            `<button type="button" role="tab" class="tab" data-action="tab" data-tab="${t.key}" aria-selected="${t.key === tab}">${t.label}${
              counts[t.key] !== undefined ? ` <span class="tab-count">${formatNumber(counts[t.key])}</span>` : ''
            }</button>`,
        ).join('')}
      </nav>
      <div class="panel-body" role="tabpanel">${body}</div>`;
  }

  root.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el || !root.contains(el)) return;
    const action = el.dataset.action;
    if (action === 'close') hooks.onClose();
    else if (action === 'tab') {
      tab = el.dataset.tab;
      render();
      root.querySelector('.panel-body').scrollTop = 0;
      hooks.onTabChange?.(tab);
    } else if (action === 'open-iv') {
      interviewId = el.dataset.id;
      render();
      root.querySelector('.panel-body').scrollTop = 0;
      hooks.onShowInterview(model().interviewById.get(interviewId));
    } else if (action === 'back') {
      interviewId = null;
      render();
      hooks.onHideInterview();
    } else if (action === 'open-cp') hooks.onOpenCheckpoint(el.dataset.id, { keepInterview: true });
  });

  function open(id, opts = {}) {
    cpId = id;
    tab = opts.tab ?? 'overview';
    interviewId = opts.interviewId ?? null;
    render();
    root.classList.add('is-open');
    root.setAttribute('aria-hidden', 'false');
    root.querySelector('.panel-body').scrollTop = 0;
  }

  function close() {
    cpId = null;
    interviewId = null;
    root.classList.remove('is-open');
    root.setAttribute('aria-hidden', 'true');
  }

  return {
    open,
    close,
    refresh: () => cpId && render(),
    isOpen: () => cpId !== null,
    currentId: () => cpId,
    currentInterviewId: () => interviewId,
    width: () => (cpId ? root.getBoundingClientRect().width : 0),
  };
}
