import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contextRowsFromGeoJSON, parseNumber, recordsFromText, toCheckpointRows } from '../src/admin/import.js';

const cats = [
  { id: 'c1', name: 'حاجز عسكري دائم' },
  { id: 'c2', name: 'بوابة حديدية' },
];

test('Arabic-Indic digits and decimal separators are understood', () => {
  assert.equal(parseNumber('٣١٫٩٥'), 31.95);
  assert.equal(parseNumber('35,21'), 35.21);
  assert.ok(Number.isNaN(parseNumber('')));
});

test('CSV with Arabic or English headers becomes checkpoint rows', () => {
  const csv = '\uFEFFالاسم,خط العرض,خط الطول,الفئة\nحاجز ١,٣١٫٩,35.2,بوابة حديدية\nحاجز ٢,31.8,35.1,فئة غير معروفة\n,31.8,35.1,\nحاجز ٤,abc,35.1,\n';
  const { rows, skipped, unmatched } = toCheckpointRows(recordsFromText(csv, 'list.csv'), cats, 'c1');
  assert.deepEqual(rows.map((r) => [r.name, r.lat, r.lng, r.category_id]), [
    ['حاجز ١', 31.9, 35.2, 'c2'],
    ['حاجز ٢', 31.8, 35.1, 'c1'],
  ]);
  assert.deepEqual(skipped.map((s) => s.line), [3, 4]);
  assert.deepEqual(unmatched, ['فئة غير معروفة']);
});

test('GeoJSON points import; non-points are skipped', () => {
  const gj = JSON.stringify({
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', properties: { name: 'A', category: 'حاجز عسكري دائم' }, geometry: { type: 'Point', coordinates: [35.2, 31.9] } },
      { type: 'Feature', properties: { name: 'L' }, geometry: { type: 'LineString', coordinates: [[35, 31], [35.1, 31.1]] } },
    ],
  });
  const { rows, skipped } = toCheckpointRows(recordsFromText(gj, 'x.geojson'), cats);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].category_id, 'c1');
  assert.equal(skipped.length, 1);
});

test('context import keeps only geometries matching the layer kind', () => {
  const gj = {
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', properties: { name: 'area' }, geometry: { type: 'MultiPolygon', coordinates: [] } },
      { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [35, 31] } },
    ],
  };
  const { rows, skipped } = contextRowsFromGeoJSON(gj, { id: 'L', kind: 'context_area' });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].name, 'area');
  assert.equal(skipped, 1);
});
