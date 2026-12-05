// Drawing on admin maps (interview routes, context layers) with Terra Draw.

import { TerraDraw, TerraDrawLineStringMode, TerraDrawPointMode, TerraDrawPolygonMode, TerraDrawSelectMode } from 'terra-draw';
import { TerraDrawMapLibreGLAdapter } from 'terra-draw-maplibre-gl-adapter';

const SELECT_BLUE = '#1b5fc1';
const toHex = (c) => (/^#[0-9a-f]{6}$/i.test(c ?? '') ? c : '#8c1c13');

/**
 * @param map  a loaded MapLibre map
 * @param colorFor (feature) => '#rrggbb'
 */
export function createDraw(map, colorFor) {
  const color = (f) => toHex(colorFor(f));
  const editable = { feature: { draggable: false, coordinates: { midpoints: true, draggable: true, deletable: true } } };
  const draw = new TerraDraw({
    adapter: new TerraDrawMapLibreGLAdapter({ map }),
    modes: [
      new TerraDrawLineStringMode({
        snapping: { toCoordinate: true },
        styles: {
          lineStringColor: color,
          lineStringWidth: 4,
          closingPointColor: '#ffffff',
          closingPointOutlineColor: '#1f1d1a',
          closingPointOutlineWidth: 2,
          closingPointWidth: 6,
          coordinatePointColor: '#ffffff',
          coordinatePointOutlineColor: '#1f1d1a',
          coordinatePointWidth: 3,
        },
      }),
      new TerraDrawPolygonMode({
        snapping: { toCoordinate: true },
        styles: { fillColor: color, fillOpacity: 0.35, outlineColor: color, outlineWidth: 2, closingPointColor: '#ffffff', closingPointOutlineColor: '#1f1d1a' },
      }),
      new TerraDrawPointMode({ styles: { pointColor: color, pointWidth: 7, pointOutlineColor: '#ffffff', pointOutlineWidth: 2 } }),
      new TerraDrawSelectMode({
        keyEvents: { deselect: 'Escape', delete: null, rotate: null, scale: null },
        flags: { linestring: editable, polygon: editable, point: { feature: { draggable: true } } },
        styles: {
          selectedLineStringColor: SELECT_BLUE,
          selectedLineStringWidth: 5,
          selectedPolygonColor: SELECT_BLUE,
          selectedPolygonOutlineColor: SELECT_BLUE,
          selectedPolygonFillOpacity: 0.3,
          selectedPointColor: SELECT_BLUE,
          selectionPointColor: '#ffffff',
          selectionPointOutlineColor: SELECT_BLUE,
          selectionPointOutlineWidth: 2,
          selectionPointWidth: 6,
          midPointColor: '#ffffff',
          midPointOutlineColor: SELECT_BLUE,
          midPointWidth: 4,
          midPointOutlineWidth: 1.5,
        },
      }),
    ],
  });
  draw.start();
  return draw;
}

const MODE_FOR_TYPE = { LineString: 'linestring', Polygon: 'polygon', Point: 'point' };

const round = (n) => Math.round(n * 1e7) / 1e7;
function roundCoords(c) {
  return typeof c[0] === 'number' ? c.map(round) : c.map(roundCoords);
}

/** Wraps a GeoJSON geometry as a Terra Draw feature, or returns null if it can't be edited. */
export function toDrawFeature(geometry, properties = {}, id = crypto.randomUUID()) {
  const mode = MODE_FOR_TYPE[geometry?.type];
  if (!mode) return null;
  return { type: 'Feature', id, geometry: { type: geometry.type, coordinates: roundCoords(geometry.coordinates) }, properties: { mode, ...properties } };
}

/** Adds features; returns the ids that Terra Draw accepted. */
export function addDrawFeatures(draw, features) {
  const results = draw.addFeatures(features.filter(Boolean));
  return results.filter((r) => r.valid).map((r) => r.id);
}

export function geometryOf(draw, id) {
  return draw.getSnapshotFeature(id)?.geometry ?? null;
}
