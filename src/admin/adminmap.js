// A map for admin sections: base map + our overlays (checkpoints, context layers).

import { createBaseMap, whenLoaded } from '../shared/basemap.js';
import { installOverlays, SRC, checkpointsGeoJSON, contextGeoJSON } from '../shared/overlays.js';

export async function createAdminMap(container, ctx, { journey = false } = {}) {
  const map = createBaseMap(container, { padding: 30 });
  if (import.meta.env.DEV) window.__adminMap = map;
  await whenLoaded(map);
  await installOverlays(map, ctx.model(), { journey, cardZoom: 24 });
  return map;
}

/** Refreshes overlay data after edits (no image/layer rebuild). */
export function refreshOverlayData(map, model, { exceptContextId = null } = {}) {
  map.getSource(SRC.checkpoints)?.setData(checkpointsGeoJSON(model));
  const ctxData = contextGeoJSON(model);
  if (exceptContextId) ctxData.features = ctxData.features.filter((f) => f.properties.id !== exceptContextId);
  map.getSource(SRC.context)?.setData(ctxData);
}
