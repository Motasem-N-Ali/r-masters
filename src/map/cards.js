// Mini-cards: past the zoom threshold every visible checkpoint shows a small card (name,
// thumbnail, 1–2 key fields). Below it, hovering a checkpoint shows the same card as a popup.

import { maplibregl } from '../shared/basemap.js';
import { escapeHtml, safeUrl } from '../shared/format.js';
import { fieldValueText } from './panel.js';

const MAX_CARDS = 80;

export function cardHtml(model, cp) {
  const category = model.legendById.get(cp.category_id);
  const facts = model.fields
    .filter((f) => f.show_on_card)
    .map((f) => ({ f, text: fieldValueText(f, cp.fields?.[f.id]) }))
    .filter((x) => x.text)
    .slice(0, 2)
    .map((x) => `<li><span>${escapeHtml(x.f.label)}:</span> <b>${escapeHtml(x.text)}</b></li>`)
    .join('');
  const thumbUrl = safeUrl(cp.thumbnail_url) || (String(cp.thumbnail_url ?? '').startsWith('data:image/') ? cp.thumbnail_url : '');
  return `
    ${thumbUrl ? `<img class="cp-card-thumb" src="${escapeHtml(thumbUrl)}" alt="">` : ''}
    <div class="cp-card-text">
      <strong class="cp-card-name">${escapeHtml(cp.name)}</strong>
      ${category ? `<span class="cp-card-cat">${escapeHtml(category.name)}</span>` : ''}
      ${facts ? `<ul class="cp-card-facts">${facts}</ul>` : ''}
    </div>`;
}

/**
 * @param {maplibregl.Map} map
 * @param {{ getModel, getSelectedId, getEmphasis, onOpen }} hooks
 */
export function createCards(map, hooks) {
  const markers = new Map(); // checkpoint id → marker
  let popup = null;
  let listening = false;

  function clear() {
    for (const marker of markers.values()) marker.remove();
    markers.clear();
  }

  function makeMarker(model, cp) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'cp-card';
    el.innerHTML = cardHtml(model, cp);
    el.setAttribute('aria-label', `فتح تفاصيل ${cp.name}`);
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      hooks.onOpen(cp.id);
    });
    return new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -17] }).setLngLat([Number(cp.lng), Number(cp.lat)]).addTo(map);
  }

  function update() {
    const model = hooks.getModel();
    if (!map.getLayer('ov-cp') || map.getZoom() < model.settings.card_zoom) {
      clear();
      return;
    }
    const ids = [...new Set(map.queryRenderedFeatures({ layers: ['ov-cp'] }).map((f) => f.properties.id))].slice(0, MAX_CARDS);
    const keep = new Set(ids);
    for (const [id, marker] of markers) {
      if (!keep.has(id)) {
        marker.remove();
        markers.delete(id);
      }
    }
    for (const id of ids) {
      const cp = model.checkpointById.get(id);
      if (cp && !markers.has(id)) markers.set(id, makeMarker(model, cp));
    }
    restyle();
  }

  /** Selected / faded state without rebuilding cards. */
  function restyle() {
    const selected = hooks.getSelectedId();
    const emphasis = hooks.getEmphasis();
    for (const [id, marker] of markers) {
      const el = marker.getElement();
      el.classList.toggle('is-selected', id === selected);
      el.classList.toggle('is-faded', Boolean(emphasis) && !emphasis.includes(id));
    }
  }

  function rebuild() {
    clear();
    update();
  }

  function hidePopup() {
    popup?.remove();
    popup = null;
  }

  function listen() {
    if (listening) return;
    listening = true;
    map.on('moveend', update);
    map.on('click', 'ov-cp', (e) => {
      const id = e.features?.[0]?.properties?.id;
      if (id) hooks.onOpen(id);
    });
    map.on('mouseenter', 'ov-cp', (e) => {
      map.getCanvas().style.cursor = 'pointer';
      const model = hooks.getModel();
      if (map.getZoom() >= model.settings.card_zoom) return;
      const cp = model.checkpointById.get(e.features?.[0]?.properties?.id);
      if (!cp) return;
      hidePopup();
      popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 18, className: 'cp-popup', maxWidth: '260px' })
        .setLngLat([Number(cp.lng), Number(cp.lat)])
        .setHTML(`<div class="cp-card is-popup">${cardHtml(model, cp)}</div>`)
        .addTo(map);
    });
    map.on('mouseleave', 'ov-cp', () => {
      map.getCanvas().style.cursor = '';
      hidePopup();
    });
  }

  return { listen, update, rebuild, restyle, hidePopup };
}
