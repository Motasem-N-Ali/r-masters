// The muted, book-like base map: Protomaps vector tiles of the West Bank served from our own
// site (public/tiles/west-bank.pmtiles), Arabic labels drawn from the bundled Arabic font.

import * as maplibregl from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { Protocol } from 'pmtiles';
import { layers, namedFlavor } from '@protomaps/basemaps';
import plexArabic400 from '@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-400-normal.woff2?url';
import plexLatin400 from '@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-latin-400-normal.woff2?url';
import plexArabic600 from '@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-600-normal.woff2?url';
import plexLatin600 from '@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-latin-600-normal.woff2?url';
import { MAX_BOUNDS, TILES_URL, WEST_BANK_BOUNDS } from './config.js';

export const FONT_REGULAR = 'Map Sans Regular';
export const FONT_BOLD = 'Map Sans Bold';

let protocolAdded = false;

/** Paper-and-ink palette, echoing the black-and-white maps in the interview book. */
const PAPER = {
  background: '#e9e3d6',
  earth: '#f5f1e8',
  park_a: '#ecebdc',
  park_b: '#ecebdc',
  wood_a: '#e7e7d6',
  wood_b: '#e7e7d6',
  scrub_a: '#eeeadb',
  scrub_b: '#eeeadb',
  hospital: '#f1ebe3',
  industrial: '#ece7de',
  school: '#f1ebe3',
  pedestrian: '#f1ede4',
  glacier: '#f5f1e8',
  sand: '#efe8d6',
  beach: '#efe8d6',
  aerodrome: '#ebe6dc',
  runway: '#ddd6c8',
  water: '#cfdadb',
  zoo: '#ecebdc',
  military: '#ebe4d8',
  buildings: '#e4ddcf',
  boundaries: '#a59d8e',
  railway: '#cfc7b8',
  pier: '#ddd6c8',
  minor_service_casing: '#e3dccd',
  minor_casing: '#ddd5c5',
  link_casing: '#d3cab8',
  major_casing_late: '#cfc5b2',
  highway_casing_late: '#c6bba6',
  major_casing_early: '#cfc5b2',
  highway_casing_early: '#c6bba6',
  other: '#f8f5ef',
  minor_service: '#fbf9f4',
  minor_a: '#fdfbf7',
  minor_b: '#fdfbf7',
  link: '#ffffff',
  major: '#ffffff',
  highway: '#fffdf8',
  roads_label_minor: '#8f8778',
  roads_label_minor_halo: '#f8f5ef',
  roads_label_major: '#7e7666',
  roads_label_major_halo: '#f8f5ef',
  ocean_label: '#7d8d90',
  subplace_label: '#857d6e',
  subplace_label_halo: '#f5f1e8',
  city_label: '#3d3830',
  city_label_halo: '#f5f1e8',
  state_label: '#9b9282',
  state_label_halo: '#f5f1e8',
  country_label: '#8d8474',
  address_label: '#a39b8b',
  address_label_halo: '#f5f1e8',
  landcover: {
    barren: '#f1ecdf',
    farmland: '#efeadb',
    forest: '#e6e6d4',
    glacier: '#f5f1e8',
    grassland: '#ecebdb',
    scrub: '#ebe8d8',
    urban_area: '#ece6da',
  },
};

function flavor() {
  const base = namedFlavor('light');
  const tunnels = {};
  for (const key of Object.keys(base)) {
    if (key.startsWith('tunnel_')) tunnels[key] = key.endsWith('casing') ? '#ddd5c5' : '#f3efe7';
    if (key.startsWith('bridges_')) tunnels[key] = key.endsWith('casing') ? '#cfc5b2' : '#ffffff';
  }
  return { ...base, ...tunnels, ...PAPER, regular: FONT_REGULAR, bold: FONT_BOLD, italic: FONT_REGULAR, pois: undefined };
}

/** Base layers without sprite icons (we ship no sprite sheet). */
function baseLayers() {
  return layers('protomaps', flavor(), { lang: 'ar' })
    .filter((l) => !['roads_oneway', 'roads_shields', 'pois'].includes(l.id))
    .map((l) => {
      if (l.type !== 'symbol' || !l.layout) return l;
      // No sprite sheet: drop icons. Arabic-only site: Arabic name, else the local name
      // (instead of Protomaps' two-line Arabic + Hebrew labels).
      const layout = Object.fromEntries(Object.entries(l.layout).filter(([k]) => !k.startsWith('icon-')));
      if ('text-field' in layout && l.id !== 'roads_shields') layout['text-field'] = ['coalesce', ['get', 'name:ar'], ['get', 'name']];
      return { ...l, layout };
    });
}

export function baseStyle() {
  return {
    version: 8,
    sources: {
      protomaps: {
        type: 'vector',
        url: `pmtiles://${TILES_URL}`,
        attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · <a href="https://protomaps.com" target="_blank" rel="noopener">Protomaps</a>',
      },
    },
    'font-faces': {
      [FONT_REGULAR]: [
        { url: plexArabic400, 'unicode-range': ['U+0600-06FF', 'U+0750-077F', 'U+0870-088E', 'U+0890-0891', 'U+0897-08E1', 'U+08E3-08FF', 'U+200C-200E', 'U+2010-2011', 'U+204F', 'U+2E41', 'U+FB50-FDFF', 'U+FE70-FE74', 'U+FE76-FEFC'] },
        { url: plexLatin400, 'unicode-range': ['U+0000-00FF', 'U+0131', 'U+0152-0153', 'U+02BB-02BC', 'U+02C6', 'U+02DA', 'U+02DC', 'U+2000-206F', 'U+20AC', 'U+2122', 'U+2191', 'U+2193', 'U+2212', 'U+2215', 'U+FEFF', 'U+FFFD'] },
      ],
      [FONT_BOLD]: [
        { url: plexArabic600, 'unicode-range': ['U+0600-06FF', 'U+0750-077F', 'U+0870-088E', 'U+0890-0891', 'U+0897-08E1', 'U+08E3-08FF', 'U+200C-200E', 'U+2010-2011', 'U+204F', 'U+2E41', 'U+FB50-FDFF', 'U+FE70-FE74', 'U+FE76-FEFC'] },
        { url: plexLatin600, 'unicode-range': ['U+0000-00FF', 'U+0131', 'U+0152-0153', 'U+02BB-02BC', 'U+02C6', 'U+02DA', 'U+02DC', 'U+2000-206F', 'U+20AC', 'U+2122', 'U+2191', 'U+2193', 'U+2212', 'U+2215', 'U+FEFF', 'U+FFFD'] },
      ],
    },
    layers: baseLayers(),
  };
}

/**
 * Creates the base map in `container`, framed on the West Bank.
 * Controls sit on the left: in this right-to-left layout the right edge belongs to the side panel.
 */
export function createBaseMap(container, { interactive = true, padding } = {}) {
  if (!protocolAdded) {
    // The bundler moves MapLibre's code, so tell it where its rendering worker now lives.
    maplibregl.setWorkerUrl(workerUrl);
    const protocol = new Protocol();
    maplibregl.addProtocol('pmtiles', protocol.tile);
    protocolAdded = true;
  }
  const map = new maplibregl.Map({
    container,
    style: baseStyle(),
    bounds: WEST_BANK_BOUNDS,
    fitBoundsOptions: { padding: padding ?? 24 },
    maxBounds: MAX_BOUNDS,
    minZoom: 7,
    maxZoom: 18,
    interactive,
    attributionControl: { compact: true },
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
  });
  map.touchZoomRotate.disableRotation();
  if (interactive) {
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-left');
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');
  }
  return map;
}

/** Id of the first label layer: fills/lines go below it so place names stay readable. */
export function firstLabelLayerId(map) {
  return map.getStyle().layers.find((l) => l.type === 'symbol')?.id;
}

export function whenLoaded(map) {
  return map.loaded() ? Promise.resolve(map) : new Promise((resolve) => map.once('load', () => resolve(map)));
}

export { maplibregl };
