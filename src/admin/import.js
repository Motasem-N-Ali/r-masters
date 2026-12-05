// Bulk import of checkpoints (CSV or GeoJSON) and context features (GeoJSON).
// Pure functions (no DOM), unit-tested.

import Papa from 'papaparse';
import { isValidLngLat } from '../shared/geo.js';

const KEYS = {
  name: ['name', 'title', 'الاسم', 'اسم', 'اسم الحاجز', 'name:ar'],
  lat: ['lat', 'latitude', 'y', 'خط العرض', 'العرض'],
  lng: ['lng', 'lon', 'long', 'longitude', 'x', 'خط الطول', 'الطول'],
  category: ['category', 'type', 'الفئة', 'النوع', 'التصنيف'],
  description: ['description', 'desc', 'notes', 'الوصف', 'وصف', 'ملاحظات'],
};

const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN = '۰۱۲۳۴۵۶۷۸۹';

/** "٣١٫٩٥" → 31.95 ; also accepts Persian digits and the Arabic decimal/comma separators. */
export function parseNumber(value) {
  if (typeof value === 'number') return value;
  const s = String(value ?? '')
    .trim()
    .replace(/[٠-٩]/g, (d) => String(ARABIC_INDIC.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(PERSIAN.indexOf(d)))
    .replace(/[٫,]/g, '.');
  return s === '' ? NaN : Number(s);
}

function pick(record, keys) {
  for (const [k, v] of Object.entries(record ?? {})) {
    if (keys.includes(String(k).trim().toLowerCase())) return v;
  }
  return undefined;
}

export function recordsFromCsv(text) {
  const parsed = Papa.parse(String(text).replace(/^﻿/, ''), { header: true, skipEmptyLines: 'greedy' });
  return parsed.data.map((row) => ({
    name: pick(row, KEYS.name),
    lat: pick(row, KEYS.lat),
    lng: pick(row, KEYS.lng),
    category: pick(row, KEYS.category),
    description: pick(row, KEYS.description),
  }));
}

export function recordsFromGeoJSON(obj) {
  const features = obj?.type === 'FeatureCollection' ? obj.features : obj?.type === 'Feature' ? [obj] : [];
  return features.map((f) => {
    const p = f.properties ?? {};
    const point = f.geometry?.type === 'Point' ? f.geometry.coordinates : null;
    return {
      name: pick(p, KEYS.name),
      lng: point?.[0],
      lat: point?.[1],
      category: pick(p, KEYS.category),
      description: pick(p, KEYS.description),
      notPoint: !point,
    };
  });
}

/** Reads a file's text into records, by extension/content. */
export function recordsFromText(text, filename = '') {
  const trimmed = String(text).trim();
  if (/\.(geo)?json$/i.test(filename) || trimmed.startsWith('{')) return recordsFromGeoJSON(JSON.parse(trimmed));
  return recordsFromCsv(text);
}

/**
 * Turns import records into checkpoint rows.
 * categories: checkpoint legend items; unknown category names fall back to defaultCategoryId.
 * @returns {{ rows, skipped: {line, reason}[], unmatched: string[] }}
 */
export function toCheckpointRows(records, categories, defaultCategoryId = null) {
  const byName = new Map(categories.map((c) => [String(c.name).trim(), c.id]));
  const rows = [];
  const skipped = [];
  const unmatched = new Set();
  records.forEach((r, i) => {
    const line = i + 1;
    const name = String(r.name ?? '').trim();
    const lat = parseNumber(r.lat);
    const lng = parseNumber(r.lng);
    if (r.notPoint) return skipped.push({ line, reason: 'ليس نقطة' });
    if (!name) return skipped.push({ line, reason: 'بلا اسم' });
    if (!isValidLngLat(lng, lat)) return skipped.push({ line, reason: 'إحداثيات غير صالحة' });
    const catName = String(r.category ?? '').trim();
    let category_id = defaultCategoryId || null;
    if (catName) {
      if (byName.has(catName)) category_id = byName.get(catName);
      else unmatched.add(catName);
    }
    rows.push({ name, lat, lng, category_id, description: String(r.description ?? '').trim(), fields: {}, thumbnail_url: null });
  });
  return { rows, skipped, unmatched: [...unmatched] };
}

const COMPATIBLE = {
  context_area: ['Polygon', 'MultiPolygon'],
  context_line: ['LineString', 'MultiLineString'],
  context_point: ['Point', 'MultiPoint'],
};

/** Context features from GeoJSON for one context legend item; skips incompatible geometries. */
export function contextRowsFromGeoJSON(obj, legendItem) {
  const features = obj?.type === 'FeatureCollection' ? obj.features : obj?.type === 'Feature' ? [obj] : [];
  const ok = COMPATIBLE[legendItem.kind] ?? [];
  const rows = [];
  let skipped = 0;
  for (const f of features) {
    if (!f?.geometry || !ok.includes(f.geometry.type)) {
      skipped++;
      continue;
    }
    const p = f.properties ?? {};
    rows.push({ legend_item_id: legendItem.id, name: String(pick(p, KEYS.name) ?? '').trim(), geometry: f.geometry });
  }
  return { rows, skipped };
}
