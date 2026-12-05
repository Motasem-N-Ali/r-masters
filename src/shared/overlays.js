// Our own map layers on top of the base map: checkpoints, context layers (settlements, bypass
// roads…) and interview journeys. Shared by the public map and the admin maps.
// Every layer carries metadata.legendId so the legend can show/hide it.

import { FONT_BOLD, firstLabelLayerId } from './basemap.js';
import { linePatternImageData, symbolImageData } from './symbols.js';
import { routeEnds } from './geo.js';
import { mirrorBracketsForMap } from './format.js';

export const SRC = {
  checkpoints: 'ov-checkpoints',
  context: 'ov-context',
  journey: 'ov-journey',
  journeyEnds: 'ov-journey-ends',
};

const EMPTY = { type: 'FeatureCollection', features: [] };
const HIDDEN_FILTER_PROP = 'category_id';

// ---------------------------------------------------------------------------------------------
// Images

function putImage(map, id, image) {
  if (map.hasImage(id)) map.removeImage(id);
  map.addImage(id, image.data, { pixelRatio: image.pixelRatio });
}

/** (Re)creates every image the legend needs: point symbols and line patterns. */
export async function syncLegendImages(map, legend) {
  const points = legend.filter((i) => i.kind === 'checkpoint' || i.kind === 'context_point');
  const rendered = await Promise.all(points.map((i) => symbolImageData(i)));
  points.forEach((item, n) => putImage(map, `sym-${item.id}`, rendered[n]));
  putImage(map, 'sym-default', await symbolImageData({ symbol: 'circle', color: '#6b6458' }));
  for (const item of legend) {
    if ((item.kind === 'travel_mode' || item.kind === 'context_line') && ['ladder', 'chain'].includes(item.line_style)) {
      putImage(map, `pat-${item.id}`, linePatternImageData(item));
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Layer specs

/** Line layers for a travel mode / context line legend item. */
export function lineLayerSpecs(prefix, source, filter, item) {
  const c = item.color || '#222';
  const w = Math.max(1, Number(item.line_width) || 3);
  const meta = { legendId: item.id };
  const base = { type: 'line', source, filter, metadata: meta, layout: { 'line-join': 'round' } };
  switch (item.line_style) {
    case 'dashed':
      return [{ ...base, id: `${prefix}-0`, layout: { ...base.layout, 'line-cap': 'butt' }, paint: { 'line-color': c, 'line-width': w, 'line-dasharray': [2.2, 1.6] } }];
    case 'dotted':
      return [{ ...base, id: `${prefix}-0`, layout: { ...base.layout, 'line-cap': 'round' }, paint: { 'line-color': c, 'line-width': w * 1.3, 'line-dasharray': [0, 2.2] } }];
    case 'double':
      return [
        { ...base, id: `${prefix}-0`, paint: { 'line-color': c, 'line-width': w * 2.2 } },
        { ...base, id: `${prefix}-1`, paint: { 'line-color': '#ffffff', 'line-width': Math.max(1, w * 0.8) } },
      ];
    case 'ladder':
    case 'chain': {
      const height = item.line_style === 'chain' ? Math.ceil(Math.max(2.5, w * 0.8) * 2 + 3) : Math.ceil(w * 1.8 + 3);
      return [{ ...base, id: `${prefix}-0`, paint: { 'line-pattern': `pat-${item.id}`, 'line-width': height } }];
    }
    default:
      return [{ ...base, id: `${prefix}-0`, layout: { ...base.layout, 'line-cap': 'round' }, paint: { 'line-color': c, 'line-width': w } }];
  }
}

function contextSpecs(item) {
  const filter = ['==', ['get', 'legend_item_id'], item.id];
  const meta = { legendId: item.id };
  const visibility = item.visible_default === false ? 'none' : 'visible';
  let specs = [];
  if (item.kind === 'context_area') {
    specs = [
      { id: `ov-ctx-fill-${item.id}`, type: 'fill', source: SRC.context, filter, metadata: meta, paint: { 'fill-color': item.color, 'fill-opacity': Number(item.fill_opacity ?? 0.6) } },
      { id: `ov-ctx-outline-${item.id}`, type: 'line', source: SRC.context, filter, metadata: meta, paint: { 'line-color': item.color, 'line-width': 1.2 } },
    ];
  } else if (item.kind === 'context_line') {
    specs = lineLayerSpecs(`ov-ctx-line-${item.id}`, SRC.context, filter, item);
  } else if (item.kind === 'context_point') {
    specs = [
      {
        id: `ov-ctx-point-${item.id}`,
        type: 'symbol',
        source: SRC.context,
        filter,
        metadata: meta,
        layout: { 'icon-image': `sym-${item.id}`, 'icon-allow-overlap': true, 'icon-size': ['interpolate', ['linear'], ['zoom'], 7, 0.55, 12, 0.8, 15, 1] },
      },
    ];
  }
  return specs.map((s) => ({ ...s, layout: { ...(s.layout ?? {}), visibility } }));
}

// ---------------------------------------------------------------------------------------------
// Data → GeoJSON

export function checkpointsGeoJSON(model) {
  return {
    type: 'FeatureCollection',
    features: model.checkpoints.map((cp) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [Number(cp.lng), Number(cp.lat)] },
      properties: {
        id: cp.id,
        name: mirrorBracketsForMap(cp.name),
        category_id: cp.category_id ?? '',
        icon: model.legendById.has(cp.category_id) ? `sym-${cp.category_id}` : 'sym-default',
      },
    })),
  };
}

export function contextGeoJSON(model) {
  return {
    type: 'FeatureCollection',
    features: model.contextFeatures
      .filter((f) => f.geometry)
      .map((f) => ({ type: 'Feature', geometry: f.geometry, properties: { id: f.id, legend_item_id: f.legend_item_id, name: f.name ?? '' } })),
  };
}

export function journeyGeoJSON(interview) {
  const features = [];
  const ends = [];
  for (const route of interview?.routes ?? []) {
    for (const f of route.features ?? []) {
      features.push({ type: 'Feature', geometry: f.geometry, properties: { mode_id: f.properties?.mode_id ?? '' } });
    }
    const e = routeEnds(route);
    if (e) {
      ends.push({ type: 'Feature', geometry: { type: 'Point', coordinates: e.start }, properties: { label: mirrorBracketsForMap(route.from), role: 'start' } });
      ends.push({ type: 'Feature', geometry: { type: 'Point', coordinates: e.end }, properties: { label: mirrorBracketsForMap(route.to), role: 'end' } });
    }
  }
  return { lines: { type: 'FeatureCollection', features }, ends: { type: 'FeatureCollection', features: ends } };
}

// ---------------------------------------------------------------------------------------------
// Install / update

function removeOverlays(map) {
  for (const layer of [...map.getStyle().layers].reverse()) {
    if (layer.id.startsWith('ov-')) map.removeLayer(layer.id);
  }
  for (const id of Object.values(SRC)) if (map.getSource(id)) map.removeSource(id);
}

/**
 * Adds (or rebuilds) all overlay layers for the given model.
 * options.cardZoom: zoom at which mini-cards replace text labels (labels hide from there on).
 * options.journey: include journey layers (public map and interview editor).
 */
export async function installOverlays(map, model, { cardZoom = 24, journey = true, checkpoints = true } = {}) {
  await syncLegendImages(map, model.legend);
  removeOverlays(map);
  const labelsBefore = firstLabelLayerId(map);

  map.addSource(SRC.context, { type: 'geojson', data: contextGeoJSON(model) });
  map.addSource(SRC.checkpoints, { type: 'geojson', data: checkpoints ? checkpointsGeoJSON(model) : EMPTY });
  map.addSource(SRC.journey, { type: 'geojson', data: EMPTY });
  map.addSource(SRC.journeyEnds, { type: 'geojson', data: EMPTY });

  // Context: areas and lines under the place labels, points above.
  const contextItems = model.legend.filter((i) => i.kind.startsWith('context_'));
  for (const item of contextItems.filter((i) => i.kind !== 'context_point')) {
    for (const spec of contextSpecs(item)) map.addLayer(spec, labelsBefore);
  }
  for (const item of contextItems.filter((i) => i.kind === 'context_point')) {
    for (const spec of contextSpecs(item)) map.addLayer(spec);
  }

  if (journey) {
    map.addLayer({
      id: 'ov-journey-halo',
      type: 'line',
      source: SRC.journey,
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': '#ffffff', 'line-width': 11, 'line-opacity': 0.8, 'line-blur': 1 },
    });
    const modeIds = new Set(model.travelModes.map((m) => m.id));
    for (const mode of model.travelModes) {
      for (const spec of lineLayerSpecs(`ov-journey-${mode.id}`, SRC.journey, ['==', ['get', 'mode_id'], mode.id], mode)) map.addLayer(spec);
    }
    // Segments whose travel mode was deleted still show, in neutral grey.
    map.addLayer({
      id: 'ov-journey-unknown',
      type: 'line',
      source: SRC.journey,
      filter: ['!', ['in', ['get', 'mode_id'], ['literal', [...modeIds]]]],
      paint: { 'line-color': '#6b6458', 'line-width': 3 },
    });
    map.addLayer({
      id: 'ov-journey-ends-circle',
      type: 'circle',
      source: SRC.journeyEnds,
      paint: { 'circle-radius': 6, 'circle-color': ['match', ['get', 'role'], 'start', '#ffffff', '#1f1d1a'], 'circle-stroke-color': '#1f1d1a', 'circle-stroke-width': 2.5 },
    });
    map.addLayer({
      id: 'ov-journey-ends-label',
      type: 'symbol',
      source: SRC.journeyEnds,
      layout: {
        'text-field': ['get', 'label'],
        'text-font': [FONT_BOLD],
        'text-size': 14,
        'text-variable-anchor': ['top', 'bottom', 'left', 'right'],
        'text-radial-offset': 0.9,
        'text-allow-overlap': true,
      },
      paint: { 'text-color': '#1f1d1a', 'text-halo-color': '#fffdf8', 'text-halo-width': 2 },
    });
  }

  map.addLayer({
    id: 'ov-cp-journey',
    type: 'circle',
    source: SRC.checkpoints,
    filter: ['in', ['get', 'id'], ['literal', []]],
    paint: { 'circle-radius': 17, 'circle-color': 'rgba(255,255,255,0.65)', 'circle-stroke-color': '#1f1d1a', 'circle-stroke-width': 1.5, 'circle-stroke-opacity': 0.6 },
  });
  map.addLayer({
    id: 'ov-cp-selected',
    type: 'circle',
    source: SRC.checkpoints,
    filter: ['==', ['get', 'id'], '__none__'],
    paint: { 'circle-radius': 20, 'circle-color': 'rgba(255,255,255,0.9)', 'circle-stroke-color': '#1f1d1a', 'circle-stroke-width': 3 },
  });
  map.addLayer({
    id: 'ov-cp',
    type: 'symbol',
    source: SRC.checkpoints,
    layout: {
      'icon-image': ['get', 'icon'],
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      'icon-size': ['interpolate', ['linear'], ['zoom'], 7, 0.62, 11, 0.85, 14, 1.05],
    },
    paint: { 'icon-opacity': 1 },
  });
  map.addLayer({
    id: 'ov-cp-label',
    type: 'symbol',
    source: SRC.checkpoints,
    minzoom: 10,
    maxzoom: cardZoom,
    layout: {
      'text-field': ['get', 'name'],
      'text-font': [FONT_BOLD],
      'text-size': 12.5,
      'text-anchor': 'top',
      'text-offset': [0, 1.25],
      'text-optional': true,
    },
    paint: { 'text-color': '#1f1d1a', 'text-halo-color': '#fffdf8', 'text-halo-width': 1.8 },
  });
}

/** Hides checkpoints of the given categories (legend toggles). */
export function setHiddenCategories(map, hiddenIds) {
  const filter = hiddenIds.length ? ['!', ['in', ['get', HIDDEN_FILTER_PROP], ['literal', hiddenIds]]] : null;
  for (const id of ['ov-cp', 'ov-cp-label']) if (map.getLayer(id)) map.setFilter(id, filter);
}

/** Shows/hides every non-checkpoint layer belonging to a legend item. */
export function setLegendLayersVisible(map, legendId, visible) {
  for (const layer of map.getStyle().layers) {
    if (layer.metadata?.legendId === legendId) map.setLayoutProperty(layer.id, 'visibility', visible ? 'visible' : 'none');
  }
}

/** Fades every checkpoint except `ids` (null = no emphasis). */
export function setCheckpointEmphasis(map, ids) {
  const opacity = ids ? ['case', ['in', ['get', 'id'], ['literal', ids]], 1, 0.22] : 1;
  if (map.getLayer('ov-cp')) map.setPaintProperty('ov-cp', 'icon-opacity', opacity);
  if (map.getLayer('ov-cp-label')) map.setPaintProperty('ov-cp-label', 'text-opacity', opacity);
}

export function setSelectedCheckpoint(map, id) {
  if (map.getLayer('ov-cp-selected')) map.setFilter('ov-cp-selected', ['==', ['get', 'id'], id ?? '__none__']);
}

export function setJourney(map, interview) {
  const { lines, ends } = journeyGeoJSON(interview);
  map.getSource(SRC.journey)?.setData(lines);
  map.getSource(SRC.journeyEnds)?.setData(ends);
  if (map.getLayer('ov-cp-journey')) map.setFilter('ov-cp-journey', ['in', ['get', 'id'], ['literal', interview?.checkpoint_ids ?? []]]);
}
