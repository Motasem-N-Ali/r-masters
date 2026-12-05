// Geometry helpers. Pure functions (no DOM), so they run under `node --test` too.
// Coordinates are GeoJSON order: [lng, lat].

const EARTH_RADIUS_M = 6371008.8;
const toRad = (deg) => (deg * Math.PI) / 180;

/** Distance in metres from point p to segment a–b (local flat projection; fine at checkpoint scale). */
export function pointToSegmentMeters(p, a, b) {
  const k = Math.cos(toRad(p[1]));
  const project = (c) => [toRad(c[0] - p[0]) * k * EARTH_RADIUS_M, toRad(c[1] - p[1]) * EARTH_RADIUS_M];
  const [ax, ay] = project(a);
  const [bx, by] = project(b);
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2));
  return Math.hypot(ax + t * dx, ay + t * dy);
}

/** Every line (as a coordinate array) inside a GeoJSON geometry. */
export function linesOf(geometry) {
  if (!geometry) return [];
  switch (geometry.type) {
    case 'LineString':
      return [geometry.coordinates];
    case 'MultiLineString':
    case 'Polygon':
      return geometry.coordinates;
    case 'MultiPolygon':
      return geometry.coordinates.flat();
    default:
      return [];
  }
}

export function distanceToGeometryMeters(point, geometry) {
  let best = Infinity;
  for (const line of linesOf(geometry)) {
    if (line.length === 1) best = Math.min(best, pointToSegmentMeters(point, line[0], line[0]));
    for (let i = 1; i < line.length; i++) {
      best = Math.min(best, pointToSegmentMeters(point, line[i - 1], line[i]));
    }
  }
  return best;
}

/** All segment features across an interview's routes. */
export function routeFeatures(routes) {
  return (routes ?? []).flatMap((r) => r.features ?? []);
}

/** Ids of checkpoints lying within maxMeters of any route segment. */
export function checkpointsNearRoutes(checkpoints, routes, maxMeters = 150) {
  const features = routeFeatures(routes);
  if (!features.length) return [];
  return checkpoints
    .filter((cp) => {
      const p = [Number(cp.lng), Number(cp.lat)];
      return features.some((f) => distanceToGeometryMeters(p, f.geometry) <= maxMeters);
    })
    .map((cp) => cp.id);
}

/** Every [lng, lat] inside any GeoJSON geometry. */
export function coordsOf(geometry) {
  if (!geometry) return [];
  if (geometry.type === 'Point') return [geometry.coordinates];
  if (geometry.type === 'MultiPoint') return geometry.coordinates;
  return linesOf(geometry).flat();
}

/** [[west, south], [east, north]] around the given coordinates, or null if none. */
export function boundsOfCoords(coords) {
  if (!coords.length) return null;
  let w = Infinity;
  let s = Infinity;
  let e = -Infinity;
  let n = -Infinity;
  for (const [x, y] of coords) {
    if (x < w) w = x;
    if (x > e) e = x;
    if (y < s) s = y;
    if (y > n) n = y;
  }
  return [
    [w, s],
    [e, n],
  ];
}

/** Start and end coordinates of a route (first segment's first point, last segment's last point). */
export function routeEnds(route) {
  const lines = (route.features ?? []).flatMap((f) => linesOf(f.geometry)).filter((l) => l.length);
  if (!lines.length) return null;
  return { start: lines[0][0], end: lines[lines.length - 1][lines[lines.length - 1].length - 1] };
}

export function isValidLngLat(lng, lat) {
  return Number.isFinite(lng) && Number.isFinite(lat) && Math.abs(lng) <= 180 && Math.abs(lat) <= 90;
}

/**
 * Where a point falls along an interview's journey, as a sortable number (route, segment,
 * vertex). Used to list an interview's checkpoints in travel order.
 */
export function journeyPositionKey(point, routes) {
  let best = { d: Infinity, key: Infinity };
  (routes ?? []).forEach((route, ri) => {
    (route.features ?? []).forEach((f, fi) => {
      linesOf(f.geometry).forEach((line) => {
        for (let i = 1; i < line.length; i++) {
          const d = pointToSegmentMeters(point, line[i - 1], line[i]);
          if (d < best.d) best = { d, key: ri * 1e9 + fi * 1e6 + i };
        }
      });
    });
  });
  return best.key;
}

/** Sorts checkpoint ids in travel order along the routes (unplaceable ones keep their order, last). */
export function sortAlongJourney(ids, checkpointById, routes) {
  return ids
    .map((id, n) => {
      const cp = checkpointById.get(id);
      return { id, n, key: cp ? journeyPositionKey([Number(cp.lng), Number(cp.lat)], routes) : Infinity };
    })
    .sort((a, b) => a.key - b.key || a.n - b.n)
    .map((x) => x.id);
}
