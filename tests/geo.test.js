import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boundsOfCoords, checkpointsNearRoutes, pointToSegmentMeters, routeEnds, sortAlongJourney } from '../src/shared/geo.js';

const seg = (coords, mode = 'm') => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: coords }, properties: { mode_id: mode } });

test('distance from a point to a segment is about right at West Bank latitudes', () => {
  // 0.001° of latitude ≈ 111 m
  const d = pointToSegmentMeters([35.2, 31.901], [35.19, 31.9], [35.21, 31.9]);
  assert.ok(Math.abs(d - 111) < 2, `got ${d}`);
  // beyond the segment's end, distance is to the end point
  const end = pointToSegmentMeters([35.22, 31.9], [35.19, 31.9], [35.21, 31.9]);
  assert.ok(end > 900 && end < 1000, `got ${end}`);
});

test('checkpoints within 150 m of a drawn route are found, others are not', () => {
  const routes = [{ features: [seg([[35.1, 31.9], [35.2, 31.9]])] }];
  const cps = [
    { id: 'on', lat: 31.9005, lng: 35.15 }, // ~55 m away
    { id: 'off', lat: 31.91, lng: 35.15 }, // ~1.1 km away
  ];
  assert.deepEqual(checkpointsNearRoutes(cps, routes), ['on']);
  assert.deepEqual(checkpointsNearRoutes(cps, []), []);
});

test('checkpoints are ordered in travel order along the journey', () => {
  const routes = [{ features: [seg([[35.1, 31.9], [35.15, 31.9]]), seg([[35.15, 31.9], [35.2, 31.95]])] }];
  const byId = new Map([
    ['late', { lat: 31.95, lng: 35.2 }],
    ['early', { lat: 31.9, lng: 35.101 }],
    ['missing', undefined],
  ]);
  assert.deepEqual(sortAlongJourney(['late', 'missing', 'early'], byId, routes), ['early', 'late', 'missing']);
});

test('route ends and bounds', () => {
  const route = { features: [seg([[1, 2], [3, 4]]), seg([[3, 4], [5, 1]])] };
  assert.deepEqual(routeEnds(route), { start: [1, 2], end: [5, 1] });
  assert.equal(routeEnds({ features: [] }), null);
  assert.deepEqual(boundsOfCoords([[1, 2], [3, 4], [5, 1]]), [[1, 1], [5, 4]]);
});
