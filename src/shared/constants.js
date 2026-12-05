// Plain constants (no browser APIs), importable from Node tests.

/** The West Bank, used to frame the map on load. [[west, south], [east, north]] */
export const WEST_BANK_BOUNDS = [
  [34.88, 31.34],
  [35.58, 32.56],
];

/** How far the viewer may pan away from the West Bank. */
export const MAX_BOUNDS = [
  [34.2, 30.95],
  [36.25, 32.95],
];

export const DEFAULT_CARD_ZOOM = 12.5;

/** Tables in dependency order (parents first). */
export const TABLES = [
  'site_settings',
  'legend_items',
  'field_definitions',
  'subject_tags',
  'checkpoints',
  'interviews',
  'social_posts',
  'context_features',
];

export const SNAPSHOT_VERSION = 1;
