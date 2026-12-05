// Built-in map symbols (recolorable) and line styles, plus helpers that turn them into
// images MapLibre can draw and swatches the legend/admin can show.

const W = '#ffffff';

/** Each symbol is drawn in a 32×32 box. `c` is the legend item's color. */
export const SYMBOLS = [
  {
    key: 'box-x',
    name: 'مربع بعلامة × (رمز الحاجز في الكتاب)',
    draw: (c) =>
      `<rect x="5" y="5" width="22" height="22" fill="${W}" stroke="${c}" stroke-width="3"/>` +
      `<path d="M9.5 9.5 22.5 22.5M22.5 9.5 9.5 22.5" stroke="${c}" stroke-width="3" stroke-linecap="round"/>`,
  },
  { key: 'square', name: 'مربع', draw: (c) => `<rect x="6" y="6" width="20" height="20" rx="2" fill="${c}" stroke="${W}" stroke-width="2.5"/>` },
  { key: 'circle', name: 'دائرة', draw: (c) => `<circle cx="16" cy="16" r="10.5" fill="${c}" stroke="${W}" stroke-width="2.5"/>` },
  { key: 'ring', name: 'حلقة', draw: (c) => `<circle cx="16" cy="16" r="10" fill="${W}" stroke="${c}" stroke-width="4.5"/>` },
  {
    key: 'triangle',
    name: 'مثلث',
    draw: (c) => `<path d="M16 4 28.5 26.5H3.5Z" fill="${c}" stroke="${W}" stroke-width="2.5" stroke-linejoin="round"/>`,
  },
  {
    key: 'flying',
    name: 'مثلث بعلامة تعجّب (حاجز طيّار)',
    draw: (c) =>
      `<path d="M16 3.5 29 27H3Z" fill="${W}" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>` +
      `<path d="M16 11v8" stroke="${c}" stroke-width="3.2" stroke-linecap="round"/><circle cx="16" cy="23" r="1.9" fill="${c}"/>`,
  },
  {
    key: 'diamond',
    name: 'معيّن',
    draw: (c) => `<path d="M16 3 29 16 16 29 3 16Z" fill="${c}" stroke="${W}" stroke-width="2.5" stroke-linejoin="round"/>`,
  },
  {
    key: 'hexagon',
    name: 'سداسي',
    draw: (c) => `<path d="M16 3.5 27 9.75v12.5L16 28.5 5 22.25V9.75Z" fill="${c}" stroke="${W}" stroke-width="2.5" stroke-linejoin="round"/>`,
  },
  {
    key: 'stop',
    name: 'إشارة توقّف',
    draw: (c) =>
      `<path d="M11 3.5h10l7.5 7.5v10L21 28.5H11L3.5 21V11Z" fill="${c}" stroke="${W}" stroke-width="2.5" stroke-linejoin="round"/>` +
      `<path d="M9.5 16h13" stroke="${W}" stroke-width="3.5" stroke-linecap="round"/>`,
  },
  {
    key: 'gate',
    name: 'بوابة حديدية',
    draw: (c) =>
      `<rect x="3.5" y="7" width="25" height="18" rx="1.5" fill="${W}" stroke="${c}" stroke-width="2.6"/>` +
      `<path d="M10 7v18M16 7v18M22 7v18" stroke="${c}" stroke-width="2.6"/>`,
  },
  {
    key: 'barrier',
    name: 'حاجز طريق مخطّط',
    draw: (c) =>
      `<rect x="3" y="10.5" width="26" height="11" fill="${W}" stroke="${c}" stroke-width="2.2"/>` +
      `<path d="M7 21.5 13 10.5M14 21.5 20 10.5M21 21.5 27 10.5" stroke="${c}" stroke-width="3.2"/>`,
  },
  {
    key: 'mound',
    name: 'ساتر ترابي',
    draw: (c) => `<path d="M3 25C6 12 11 7 16 7s10 5 13 18Z" fill="${c}" stroke="${W}" stroke-width="2.5" stroke-linejoin="round"/>`,
  },
  {
    key: 'blocks',
    name: 'مكعّبات إسمنتية',
    draw: (c) =>
      `<rect x="3" y="15" width="8.5" height="10" fill="${c}" stroke="${W}" stroke-width="2"/>` +
      `<rect x="11.75" y="15" width="8.5" height="10" fill="${c}" stroke="${W}" stroke-width="2"/>` +
      `<rect x="20.5" y="15" width="8.5" height="10" fill="${c}" stroke="${W}" stroke-width="2"/>` +
      `<rect x="7.5" y="6" width="8.5" height="9" fill="${c}" stroke="${W}" stroke-width="2"/>` +
      `<rect x="16" y="6" width="8.5" height="9" fill="${c}" stroke="${W}" stroke-width="2"/>`,
  },
  {
    key: 'tower',
    name: 'برج مراقبة',
    draw: (c) =>
      `<path d="M10 28 13 12h6l3 16" fill="none" stroke="${W}" stroke-width="5" stroke-linejoin="round"/>` +
      `<path d="M10 28 13 12h6l3 16M11.5 21h9" fill="none" stroke="${c}" stroke-width="2.4" stroke-linejoin="round"/>` +
      `<rect x="9" y="4" width="14" height="8" rx="1" fill="${c}" stroke="${W}" stroke-width="2"/>`,
  },
  {
    key: 'clock',
    name: 'ساعة (انتظار)',
    draw: (c) =>
      `<circle cx="16" cy="16" r="11.5" fill="${W}" stroke="${c}" stroke-width="3"/>` +
      `<path d="M16 9v7.5l5 3" fill="none" stroke="${c}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  {
    key: 'x-mark',
    name: 'علامة ×',
    draw: (c) =>
      `<path d="M8 8 24 24M24 8 8 24" stroke="${W}" stroke-width="9" stroke-linecap="round"/>` +
      `<path d="M8 8 24 24M24 8 8 24" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`,
  },
  {
    key: 'star',
    name: 'نجمة',
    draw: (c) =>
      `<path d="m16 3.5 3.7 7.6 8.3 1.2-6 5.9 1.4 8.3L16 22.6l-7.4 3.9L10 18.2l-6-5.9 8.3-1.2Z" fill="${c}" stroke="${W}" stroke-width="2.2" stroke-linejoin="round"/>`,
  },
  {
    key: 'pin',
    name: 'دبّوس',
    draw: (c) =>
      `<path d="M16 29.5S6 19 6 12.5a10 10 0 0 1 20 0C26 19 16 29.5 16 29.5Z" fill="${c}" stroke="${W}" stroke-width="2.2"/>` +
      `<circle cx="16" cy="12.5" r="3.8" fill="${W}"/>`,
  },
  {
    key: 'flag',
    name: 'راية',
    draw: (c) =>
      `<path d="M8 29V4" stroke="${W}" stroke-width="5" stroke-linecap="round"/><path d="M8 29V4" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/>` +
      `<path d="M9 5h16l-4 5.5 4 5.5H9Z" fill="${c}" stroke="${W}" stroke-width="2" stroke-linejoin="round"/>`,
  },
  {
    key: 'house',
    name: 'تجمّع سكاني',
    draw: (c) => `<path d="M4 15 16 5l12 10v12.5H4Z" fill="${c}" stroke="${W}" stroke-width="2.4" stroke-linejoin="round"/><rect x="13" y="19" width="6" height="8.5" fill="${W}"/>`,
  },
  {
    key: 'fence',
    name: 'جدار / سياج',
    draw: (c) =>
      `<rect x="3" y="8" width="26" height="16" fill="${W}" stroke="${c}" stroke-width="2.2"/>` +
      `<path d="M3 16h26M10 8v8M22 8v8M16 16v8M6 16v8M26 16v8" stroke="${c}" stroke-width="2"/>`,
  },
  { key: 'dot', name: 'نقطة صغيرة', draw: (c) => `<circle cx="16" cy="16" r="6.5" fill="${c}" stroke="${W}" stroke-width="2.5"/>` },
];

const SYMBOL_BY_KEY = new Map(SYMBOLS.map((s) => [s.key, s]));

export function symbolSvg(key, color = '#222222') {
  const symbol = SYMBOL_BY_KEY.get(key) ?? SYMBOL_BY_KEY.get('circle');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">${symbol.draw(color)}</svg>`;
}

export function svgDataUrl(svg) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Image URL for a point legend item (built-in symbol or uploaded SVG). */
export function symbolUrl(item) {
  if (item?.symbol === 'custom' && item.symbol_url) return item.symbol_url;
  return svgDataUrl(symbolSvg(item?.symbol, item?.color));
}

// ---------------------------------------------------------------------------------------------
// Line styles (travel modes, context lines). Names follow the book's legend where possible.

export const LINE_STYLES = [
  { key: 'solid', name: 'خط متّصل' },
  { key: 'dashed', name: 'خط متقطّع' },
  { key: 'dotted', name: 'نقاط' },
  { key: 'double', name: 'خط مزدوج' },
  { key: 'ladder', name: 'خط مُسلّم (مثل طريق ترابي في الكتاب)' },
  { key: 'chain', name: 'سلسلة حلقات (مثل الطريق المعبّد في الكتاب)' },
];

/** A small SVG sample of a line style, used in the legend and the admin. */
export function lineSwatchSvg(item, width = 46, height = 16) {
  const c = item?.color ?? '#222';
  const w = Math.max(1.5, Math.min(Number(item?.line_width) || 3, 7));
  const y = height / 2;
  let body;
  switch (item?.line_style) {
    case 'dashed':
      body = `<path d="M2 ${y}H${width - 2}" stroke="${c}" stroke-width="${w}" stroke-dasharray="${w * 2.2} ${w * 1.6}"/>`;
      break;
    case 'dotted':
      body = `<path d="M${w} ${y}H${width - w}" stroke="${c}" stroke-width="${w * 1.3}" stroke-linecap="round" stroke-dasharray="0 ${w * 2.4}"/>`;
      break;
    case 'double':
      body =
        `<path d="M2 ${y}H${width - 2}" stroke="${c}" stroke-width="${w * 2.2}"/>` +
        `<path d="M2 ${y}H${width - 2}" stroke="#fff" stroke-width="${w * 0.8}"/>`;
      break;
    case 'ladder': {
      const h = w * 1.6;
      let ticks = '';
      for (let x = 4; x < width - 2; x += 5) ticks += `M${x} ${y - h / 2}v${h}`;
      body = `<path d="M2 ${y - h / 2}H${width - 2}M2 ${y + h / 2}H${width - 2}${ticks}" stroke="${c}" stroke-width="1.4" fill="none"/>`;
      break;
    }
    case 'chain': {
      const r = Math.max(2, w * 0.75);
      let rings = '';
      for (let x = 2 + r; x < width - r; x += r * 2.4) rings += `<circle cx="${x}" cy="${y}" r="${r}"/>`;
      body = `<g fill="#fff" stroke="${c}" stroke-width="1.5">${rings}</g>`;
      break;
    }
    default:
      body = `<path d="M2 ${y}H${width - 2}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" fill="none">${body}</svg>`;
}

/** A small SVG sample of an area legend item. */
export function areaSwatchSvg(item, width = 30, height = 20) {
  const c = item?.color ?? '#222';
  const o = Number(item?.fill_opacity ?? 0.6);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><path d="M3 6 9 2l10 2 8 5-2 8-12 1-9-4Z" fill="${c}" fill-opacity="${o}" stroke="${c}" stroke-width="1.5"/></svg>`;
}

/** Swatch markup for any legend item. */
export function swatchHtml(item) {
  if (!item) return '';
  if (item.kind === 'travel_mode' || item.kind === 'context_line') return lineSwatchSvg(item);
  if (item.kind === 'context_area') return areaSwatchSvg(item);
  return `<img src="${symbolUrl(item).replace(/"/g, '&quot;')}" width="22" height="22" alt="">`;
}

// ---------------------------------------------------------------------------------------------
// Browser-only: rasterising images for MapLibre.

const PIXEL_RATIO = 2;

async function loadImage(url) {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = url;
  await img.decode();
  return img;
}

/** Rasterises a point legend item to ImageData for map.addImage. Falls back to a circle. */
export async function symbolImageData(item, cssSize = 26) {
  const px = Math.round(cssSize * (Number(item?.size) || 1) * PIXEL_RATIO);
  let img;
  try {
    img = await loadImage(symbolUrl(item));
  } catch {
    img = await loadImage(svgDataUrl(symbolSvg('circle', item?.color)));
  }
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext('2d');
  // Keep aspect ratio for uploaded icons.
  const scale = Math.min(px / (img.naturalWidth || px), px / (img.naturalHeight || px));
  const w = (img.naturalWidth || px) * scale;
  const h = (img.naturalHeight || px) * scale;
  ctx.drawImage(img, (px - w) / 2, (px - h) / 2, w, h);
  return { data: ctx.getImageData(0, 0, px, px), pixelRatio: PIXEL_RATIO };
}

/** Pattern image for "ladder" / "chain" line styles. Returns { data, pixelRatio, height }. */
export function linePatternImageData(item) {
  const c = item?.color ?? '#222';
  const w = Math.max(2, Number(item?.line_width) || 3);
  const r = PIXEL_RATIO;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (item.line_style === 'chain') {
    const radius = Math.max(2.5, w * 0.8);
    const height = Math.ceil(radius * 2 + 3);
    const step = Math.ceil(radius * 2.5);
    canvas.width = step * r;
    canvas.height = height * r;
    ctx.scale(r, r);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = c;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(step / 2, height / 2, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    return { data: ctx.getImageData(0, 0, canvas.width, canvas.height), pixelRatio: r, height };
  }
  // ladder
  const height = Math.ceil(w * 1.8 + 3);
  const step = 6;
  canvas.width = step * r;
  canvas.height = height * r;
  ctx.scale(r, r);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(0, 1, step, height - 2);
  ctx.strokeStyle = c;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 1.25);
  ctx.lineTo(step, 1.25);
  ctx.moveTo(0, height - 1.25);
  ctx.lineTo(step, height - 1.25);
  ctx.moveTo(step / 2, 1);
  ctx.lineTo(step / 2, height - 1);
  ctx.stroke();
  return { data: ctx.getImageData(0, 0, canvas.width, canvas.height), pixelRatio: r, height };
}
