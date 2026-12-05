// Turns a raw snapshot ({ tables: { checkpoints: [...], ... } }) into the indexed model the
// map and admin read from. Pure (no DOM), so it is unit-tested.

import { SNAPSHOT_VERSION, TABLES, DEFAULT_CARD_ZOOM } from './constants.js';
import { bySort, compareLoose } from './format.js';

export function emptySnapshot() {
  return { version: SNAPSHOT_VERSION, exported_at: null, tables: Object.fromEntries(TABLES.map((t) => [t, []])) };
}

/** Throws a readable (Arabic) error when `obj` is not a snapshot this site wrote. */
export function validateSnapshot(obj) {
  if (!obj || typeof obj !== 'object' || !obj.tables || typeof obj.tables !== 'object') {
    throw new Error('الملف ليس نسخة احتياطية صالحة من هذا الموقع.');
  }
  if (obj.version !== SNAPSHOT_VERSION) {
    throw new Error(`إصدار النسخة الاحتياطية (${obj.version}) غير مدعوم.`);
  }
  for (const t of TABLES) {
    if (obj.tables[t] !== undefined && !Array.isArray(obj.tables[t])) throw new Error(`الجدول «${t}» في الملف تالف.`);
  }
  return obj;
}

export function buildModel(snapshot) {
  const t = { ...emptySnapshot().tables, ...(snapshot?.tables ?? {}) };
  const settings = { about_title: '', about_body: '', card_zoom: DEFAULT_CARD_ZOOM, ...(t.site_settings[0] ?? {}) };

  const legend = [...t.legend_items].sort(bySort);
  const legendById = new Map(legend.map((i) => [i.id, i]));
  const fields = [...t.field_definitions].sort(bySort);
  const tags = [...t.subject_tags].sort(bySort);
  const tagById = new Map(tags.map((x) => [x.id, x]));

  const checkpoints = [...t.checkpoints]
    .filter((cp) => Number.isFinite(Number(cp.lat)) && Number.isFinite(Number(cp.lng)))
    .sort((a, b) => compareLoose(a.name, b.name));
  const checkpointById = new Map(checkpoints.map((cp) => [cp.id, cp]));

  const interviews = [...t.interviews].map(normalizeInterview).sort((a, b) => compareLoose(a.number, b.number));
  const interviewById = new Map(interviews.map((i) => [i.id, i]));
  const interviewsByCheckpoint = new Map();
  for (const iv of interviews) {
    for (const cpId of iv.checkpoint_ids) {
      if (!interviewsByCheckpoint.has(cpId)) interviewsByCheckpoint.set(cpId, []);
      interviewsByCheckpoint.get(cpId).push(iv);
    }
  }

  const posts = [...t.social_posts].sort((a, b) => String(b.posted_at ?? '').localeCompare(String(a.posted_at ?? '')));
  const postsByCheckpoint = new Map();
  for (const p of posts) {
    if (!postsByCheckpoint.has(p.checkpoint_id)) postsByCheckpoint.set(p.checkpoint_id, []);
    postsByCheckpoint.get(p.checkpoint_id).push(p);
  }

  return {
    settings: { ...settings, card_zoom: Number(settings.card_zoom) || DEFAULT_CARD_ZOOM },
    legend,
    legendById,
    categories: legend.filter((i) => i.kind === 'checkpoint'),
    travelModes: legend.filter((i) => i.kind === 'travel_mode'),
    contextItems: legend.filter((i) => i.kind.startsWith('context_')),
    fields,
    tags,
    tagById,
    checkpoints,
    checkpointById,
    interviews,
    interviewById,
    interviewsByCheckpoint,
    posts,
    postsByCheckpoint,
    contextFeatures: [...t.context_features],
  };
}

function normalizeInterview(iv) {
  return {
    ...iv,
    tag_ids: Array.isArray(iv.tag_ids) ? iv.tag_ids : [],
    checkpoint_ids: Array.isArray(iv.checkpoint_ids) ? iv.checkpoint_ids : [],
    routes: Array.isArray(iv.routes) ? iv.routes : [],
    youtube_links: Array.isArray(iv.youtube_links) ? iv.youtube_links : [],
  };
}

/** Ids of checkpoints that have at least one interview carrying the tag. */
export function checkpointIdsForTag(model, tagId) {
  const ids = new Set();
  for (const iv of model.interviews) {
    if (iv.tag_ids.includes(tagId)) iv.checkpoint_ids.forEach((id) => ids.add(id));
  }
  return [...ids];
}
