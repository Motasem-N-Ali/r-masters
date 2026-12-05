// Small text/format helpers shared by the map and the admin panel.

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

/** Plain text with blank lines → <p> paragraphs, single newlines → <br>. Escapes HTML. */
export function paragraphs(text) {
  const clean = String(text ?? '').trim();
  if (!clean) return '';
  return clean
    .split(/\n\s*\n/)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

// Palestinian Arabic: Levantine month names (كانون الثاني…) and Arabic-Indic digits, as in the book.
const LOCALE = 'ar-PS';
const dateFormatter = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' });
const numberFormatter = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 6 });

/** "2024-03-05" → "٥ آذار ٢٠٢٤". Returns '' for empty/invalid input. */
export function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(`${String(iso).slice(0, 10)}T12:00:00`);
  return Number.isNaN(d.getTime()) ? String(iso) : dateFormatter.format(d);
}

export function formatNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? numberFormatter.format(n) : String(value ?? '');
}

/** Only http(s) links are rendered as clickable. */
export function safeUrl(url) {
  try {
    const u = new URL(String(url ?? '').trim());
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : '';
  } catch {
    return '';
  }
}

/** Sort helper for interview numbers like "8", "15", "15/1+2". */
export function compareLoose(a, b) {
  return String(a ?? '').localeCompare(String(b ?? ''), 'ar', { numeric: true });
}

export function bySort(a, b) {
  return (a.sort ?? 0) - (b.sort ?? 0) || compareLoose(a.name ?? a.label, b.name ?? b.label);
}

export function debounce(fn, ms) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

export function uuid() {
  return crypto.randomUUID();
}

const MIRRORED = { '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<', '«': '»', '»': '«' };

/**
 * MapLibre lays out Arabic labels right-to-left but does not mirror brackets, so "حاجز (أ)"
 * would show as "حاجز )أ(". Pre-mirroring them in Arabic labels fixes the drawn result.
 */
export function mirrorBracketsForMap(text) {
  const s = String(text ?? '');
  return /[؀-ۿ]/.test(s) ? s.replace(/[()[\]{}<>«»]/g, (ch) => MIRRORED[ch]) : s;
}
