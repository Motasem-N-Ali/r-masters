import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildModel, checkpointIdsForTag, emptySnapshot, validateSnapshot } from '../src/shared/model.js';
import { DEMO_TABLES } from '../src/shared/backend/demo-data.js';

test('model indexes interviews and posts by checkpoint', () => {
  const m = buildModel({ tables: DEMO_TABLES });
  const cpA = m.checkpoints.find((c) => c.name === 'حاجز تجريبي (أ)');
  assert.equal(m.interviewsByCheckpoint.get(cpA.id).length, 1);
  assert.equal(m.postsByCheckpoint.get(cpA.id).length, 2);
  // posts newest first
  const dates = m.postsByCheckpoint.get(cpA.id).map((p) => p.posted_at);
  assert.deepEqual(dates, [...dates].sort().reverse());
  assert.equal(m.categories.length, 4);
  assert.equal(m.travelModes.length, 3);
});

test('tag filter finds checkpoints of interviews carrying the tag', () => {
  const m = buildModel({ tables: DEMO_TABLES });
  const injury = m.tags.find((t) => t.name === 'إصابة');
  const ids = checkpointIdsForTag(m, injury.id);
  assert.deepEqual(ids.map((id) => m.checkpointById.get(id).name), ['حاجز تجريبي (ج)']);
});

test('a missing or partial snapshot still builds an empty, usable model', () => {
  const m = buildModel(null);
  assert.equal(m.checkpoints.length, 0);
  assert.equal(m.settings.card_zoom, 12.5);
  const partial = buildModel({ tables: { checkpoints: [{ id: 'x', name: 'n', lat: '31.9', lng: '35.2' }, { id: 'bad', name: 'b', lat: null, lng: 'x' }] } });
  assert.deepEqual(partial.checkpoints.map((c) => c.id), ['x']);
});

test('interview numbers sort naturally', () => {
  const iv = (number) => ({ id: number, number });
  const m = buildModel({ tables: { interviews: [iv('15'), iv('8'), iv('15/1+2'), iv('2')] } });
  assert.deepEqual(m.interviews.map((i) => i.number), ['2', '8', '15', '15/1+2']);
});

test('snapshot validation accepts our format and rejects others', () => {
  assert.doesNotThrow(() => validateSnapshot(emptySnapshot()));
  assert.throws(() => validateSnapshot({ hello: 1 }));
  assert.throws(() => validateSnapshot({ version: 99, tables: {} }));
  assert.throws(() => validateSnapshot({ version: 1, tables: { checkpoints: 'nope' } }));
});
