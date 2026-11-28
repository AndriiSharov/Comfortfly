/* Map view - src/map.js
 *
 * Owner: Agent 2 (codex/map-ui). Contract: docs/map/HANDOFF.md and
 * data/schema/place.schema.json. Agent 1 mounts this module and calls it;
 * this file touches nothing outside its mount.
 *
 * What this release is (docs/map/HANDOFF.md, Round 11 of HANDOFFS.md): the
 * 62 verified place records ship WITHOUT positions - the measured gate
 * offsets were withdrawn because Fraport reserves reproduction of its map
 * content (docs/map/EVIDENCE.md R1-R2). So the passenger-facing product is
 * a searchable directory: floor, area, access, sources and a place-specific
 * official deep link per record. No record gets a pin. The schematic board
 * exists to keep the renderer honest about geometry; it stays empty in the
 * passenger-facing view.
 *
 * Development fixtures (documented constants in this file, ids prefixed
 * dev-, labelled "Development fixtures" in the UI) exist only to exercise
 * zoom, pan, clustering and marker selection with real geometry. They never
 * mix with the directory: initMap({ fixtures: true }) shows ONLY fixtures.
 *
 * Data discipline (from the handoff):
 *   - position: null never gets a pin; it stays searchable and offers its
 *     officialMapUrl instead.
 *   - position-withheld renders exactly like area-only.
 *   - accessArea is shown as the source states it; unknown stays unknown.
 *   - Counts describe what the dataset contains, never "complete coverage".
 *   - Business times: the records' sources state none, so the map shows none.
 *
 * URL: #map?floor=2&place=<id> via history.replaceState (never pushState);
 * popstate and hashchange restore what the URL says. floor accepts only
 * 1 or 2; an unknown place id is ignored, not fatal.
 */

import { searchTerms } from '/matcher.js';

const MIN_SCALE = 0.6;
const MAX_SCALE = 5;

const TERMINAL = 'Terminal 1';
const DEFAULT_FLOOR = 'Level 2';
const FLOORS = ['Level 1', 'Level 2'];

/* ------------------------------------------------------------------ utils */

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const svgEl = (name) => document.createElementNS('http://www.w3.org/2000/svg', name);

const live = () => document.getElementById('live-region');
/** Polite screen-reader announcement; silently ignored when the host page
 *  (Agent 1's shell) provides no #live-region element. */
function announce(text) {
  const node = live();
  if (!node) return;
  node.textContent = '';
  window.setTimeout(function () { node.textContent = text; }, 30);
}

function floorNumber(floor) {
  const n = Number(String(floor).replace(/[^0-9]/g, ''));
  return Number.isFinite(n) ? n : null;
}

/** Euclidean distance in plane coordinates. */
function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/* ------------------------------------------------------- category visuals */

/** Simple stroked pictograms, drawn around (0,0) inside a ~24x24 box. */
const CATEGORY_ICONS = {
  pharmacy: 'M12 5v14M5 12h14',
  medical: 'M12 5v14M5 12h14M4 4l16 16',
  accessibility: 'M12 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm-4 6h8l-2 4v6m-6-6 6 6',
  'service-point': 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 4v5l3 3',
  information: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 7v5m0-8.5v.5',
  gate: 'M4 20V8l8-4 8 4v12M9 20v-6h6v6',
  'check-in': 'M5 20h14M7 16V8a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v8M10 12h4',
  security: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3Zm-3 9 2 2 4-4',
  'border-control': 'M4 20h16M6 20V6h12v14M12 6v14M6 10h12M6 15h12',
  transfer: 'M4 17h16M6 17V9m4 8V9m4 8V9m4 8V9M4 9h16M7 6l2-2m4 2 2-2',
  restroom: 'M9 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm-2 6h4l2 4h-2v6H9v-6H7l2-4m8-6a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm0 6h2l1 10h-2l-1-5-1 5h-2l1-10Z',
  food: 'M7 3v8m3-8v8M8.5 11v10M15 3c-1.5 2-2 4-2 6h4V3h-2Zm-2 6v12',
  shopping: 'M6 8h12l-1 12H7L6 8Zm3 0a3 3 0 0 1 6 0',
  lounge: 'M5 18v-6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v6M5 18h14M8 10V7h8v3',
  transport: 'M7 4h10l2 12H5L7 4Zm1 16a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Zm8 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM6 12h12',
  other: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z',
};

const CATEGORY_COLOURS = {
  pharmacy: '#006D68',
  medical: '#9D2235',
  accessibility: '#12457f',
  'service-point': '#10243A',
  information: '#10243A',
  gate: '#12457f',
  'check-in': '#445263',
  security: '#8A5300',
  'border-control': '#445263',
  transfer: '#12457f',
  restroom: '#445263',
  food: '#8A5300',
  shopping: '#10243A',
  lounge: '#10243A',
  transport: '#10243A',
  other: '#445263',
};

function categoryLabel(category) {
  const words = String(category || 'other').split('-');
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

/* ------------------------------------------------------------ state/store */

const state = {
  mount: null,
  root: null,
  svg: null,
  layers: null,
  controls: null,
  places: [],
  planes: [],
  fixtures: false,
  mode: 'empty',
  errorMessage: '',
  floor: DEFAULT_FLOOR,
  placeId: null,
  query: '',
  transform: { scale: 1, tx: 0, ty: 0 },
  onSelect: null,
  fitted: false,
  initialised: false,
  notice: '',
};

const byId = new Map();

/* ------------------------------------------------------------ URL contract */

function writeUrl() {
  if (!state.initialised) return;
  const params = new URLSearchParams();
  const n = floorNumber(state.floor);
  if (n) params.set('floor', String(n));
  if (state.placeId) params.set('place', state.placeId);
  const hash = params.size ? `#map?${params.toString()}` : '#map';
  history.replaceState(state.historyState ?? null, '', hash);
}

function readUrl() {
  const hash = location.hash || '';
  const match = /#map\?(.*)$/.exec(hash);
  const result = { floor: null, placeId: null };
  if (!match) return result;
  const params = new URLSearchParams(match[1]);
  const f = params.get('floor');
  if (f === '1' || f === '2') result.floor = `Level ${f}`;
  const place = params.get('place');
  if (place) result.placeId = place;
  return result;
}

/** Restore floor and place when the shell navigates back or the hash
 *  changes. An unknown place id is ignored; the current floor stays. */
function onHashChange() {
  // Every anchor in the page changes the hash, and the skip link does so on the
  // first Tab press. Without this guard an unrelated anchor wiped the selected
  // place and announced "restored from the address bar" over the true message.
  if (!/#map(\?|$)/.test(location.hash || '')) return;
  const parsed = readUrl();
  const place = parsed.placeId ? byId.get(parsed.placeId) : null;
  state.placeId = place ? place.id : null;
  state.floor = parsed.floor || (place ? place.floor : DEFAULT_FLOOR);
  fitFloor();
  render();
  announce('Restored from the address bar.');
}

/* --------------------------------------------------------------- fixtures */

/** Development fixtures, clearly labelled in the UI, used only through
 *  initMap({ fixtures: true }). Their coordinates are hand-drawn schematic
 *  values (they demo zoom/pan/clustering; they are not airport data). The
 *  Service Point and the mobility service carry position: null to exercise
 *  the no-pin path that every real record takes. No fixture states business
 *  times, so the map shows none. These constants are never passed to the
 *  passenger-facing directory path. */
const FIXTURE_TAG = 'Development fixtures';

const FIXTURES = [
  {
    id: 'dev-gate-b12',
    name: 'Gate B12 (development fixture)',
    category: 'gate',
    searchAliases: ['b12'],
    terminal: TERMINAL,
    floor: 'Level 2',
    area: 'B',
    accessArea: 'after-security',
    position: { x: -113, y: -84, plane: 'fra-t1-l2-2026-11-28' },
    floorPlanVersion: 'fra-t1-l2-2026-11-28',
    positionPrecision: 'verified-pin',
    officialMapUrl: 'https://map.frankfurt-airport.com/?v=map&a=t1&lv=2',
    sources: [{
      id: 'fra-airport-map',
      title: 'Development fixture - schematic demo pin',
      publisher: 'Comfortfly (not airport data)',
      url: 'https://www.frankfurt-airport.com/en/at-the-airport/orientation/airport-map.html',
      dateChecked: '2026-11-28',
      sourceUpdated: null,
    }],
    dateChecked: '2026-11-28',
    informationStatus: 'verified',
  },
  {
    id: 'dev-gate-b41',
    name: 'Gate B41 (development fixture)',
    category: 'gate',
    searchAliases: ['b41'],
    terminal: TERMINAL,
    floor: 'Level 2',
    area: 'B',
    accessArea: 'after-security',
    position: { x: 167, y: -12, plane: 'fra-t1-l2-2026-11-28' },
    floorPlanVersion: 'fra-t1-l2-2026-11-28',
    positionPrecision: 'verified-pin',
    officialMapUrl: 'https://map.frankfurt-airport.com/?v=map&a=t1&lv=2',
    sources: [{
      id: 'fra-airport-map',
      title: 'Development fixture - schematic demo pin',
      publisher: 'Comfortfly (not airport data)',
      url: 'https://www.frankfurt-airport.com/en/at-the-airport/orientation/airport-map.html',
      dateChecked: '2026-11-28',
      sourceUpdated: null,
    }],
    dateChecked: '2026-11-28',
    informationStatus: 'verified',
  },
  {
    id: 'dev-gate-c13',
    name: 'Gate C13 (development fixture)',
    category: 'gate',
    searchAliases: ['c13'],
    terminal: TERMINAL,
    floor: 'Level 2',
    area: 'C',
    accessArea: 'after-security',
    position: { x: 741, y: -207, plane: 'fra-t1-l2-2026-11-28' },
    floorPlanVersion: 'fra-t1-l2-2026-11-28',
    positionPrecision: 'verified-pin',
    officialMapUrl: 'https://map.frankfurt-airport.com/?v=map&a=t1&lv=2',
    sources: [{
      id: 'fra-airport-map',
      title: 'Development fixture - schematic demo pin',
      publisher: 'Comfortfly (not airport data)',
      url: 'https://www.frankfurt-airport.com/en/at-the-airport/orientation/airport-map.html',
      dateChecked: '2026-11-28',
      sourceUpdated: null,
    }],
    dateChecked: '2026-11-28',
    informationStatus: 'verified',
  },
  {
    id: 'dev-gate-a7',
    name: 'Gate A7 (development fixture)',
    category: 'gate',
    searchAliases: ['a7'],
    terminal: TERMINAL,
    floor: 'Level 1',
    area: 'A',
    accessArea: 'after-security',
    position: { x: -537, y: -132, plane: 'fra-t1-l1-2026-11-28' },
    floorPlanVersion: 'fra-t1-l1-2026-11-28',
    positionPrecision: 'verified-pin',
    officialMapUrl: 'https://map.frankfurt-airport.com/?v=map&a=t1&lv=1',
    sources: [{
      id: 'fra-airport-map',
      title: 'Development fixture - schematic demo pin',
      publisher: 'Comfortfly (not airport data)',
      url: 'https://www.frankfurt-airport.com/en/at-the-airport/orientation/airport-map.html',
      dateChecked: '2026-11-28',
      sourceUpdated: null,
    }],
    dateChecked: '2026-11-28',
    informationStatus: 'verified',
  },
  {
    id: 'dev-gate-a9',
    name: 'Gate A9 (development fixture)',
    category: 'gate',
    searchAliases: ['a9'],
    terminal: TERMINAL,
    floor: 'Level 1',
    area: 'A',
    accessArea: 'after-security',
    position: { x: -623, y: -99, plane: 'fra-t1-l1-2026-11-28' },
    floorPlanVersion: 'fra-t1-l1-2026-11-28',
    positionPrecision: 'verified-pin',
    officialMapUrl: 'https://map.frankfurt-airport.com/?v=map&a=t1&lv=1',
    sources: [{
      id: 'fra-airport-map',
      title: 'Development fixture - schematic demo pin',
      publisher: 'Comfortfly (not airport data)',
      url: 'https://www.frankfurt-airport.com/en/at-the-airport/orientation/airport-map.html',
      dateChecked: '2026-11-28',
      sourceUpdated: null,
    }],
    dateChecked: '2026-11-28',
    informationStatus: 'verified',
  },
  {
    id: 'dev-pharmacy-b',
    name: 'Pharmacy, Area B (development fixture)',
    category: 'pharmacy',
    searchAliases: ['apotheke', 'medicine', 'chemist'],
    terminal: TERMINAL,
    floor: 'Level 2',
    area: 'B',
    accessArea: 'public',
    position: { x: -113, y: -84, plane: 'fra-t1-l2-2026-11-28' },
    floorPlanVersion: 'fra-t1-l2-2026-11-28',
    positionPrecision: 'verified-pin',
    officialMapUrl: 'https://map.frankfurt-airport.com/?v=map&a=t1&lv=2',
    sources: [{
      id: 'fra-airport-map',
      title: 'Development fixture - schematic demo pin',
      publisher: 'Comfortfly (not airport data)',
      url: 'https://www.frankfurt-airport.com/en/at-the-airport/orientation/airport-map.html',
      dateChecked: '2026-11-28',
      sourceUpdated: null,
    }],
    dateChecked: '2026-11-28',
    informationStatus: 'verified',
  },
  {
    id: 'dev-service-point-b',
    name: 'Service Point, Area B (development fixture)',
    category: 'service-point',
    searchAliases: ['information', 'help desk'],
    terminal: TERMINAL,
    floor: 'Level 2',
    area: 'B',
    accessArea: 'public',
    position: null,
    floorPlanVersion: 'fra-t1-l2-2026-11-28',
    positionPrecision: 'area-only',
    officialMapUrl: 'https://map.frankfurt-airport.com/?v=map&a=t1&lv=2',
    sources: [{
      id: 'fra-airport-map',
      title: 'Development fixture - no-pin demo record',
      publisher: 'Comfortfly (not airport data)',
      url: 'https://www.frankfurt-airport.com/en/at-the-airport/orientation/airport-map.html',
      dateChecked: '2026-11-28',
      sourceUpdated: null,
    }],
    dateChecked: '2026-11-28',
    informationStatus: 'verified',
  },
  {
    id: 'dev-mobility-service',
    name: 'Mobility Service (development fixture)',
    category: 'accessibility',
    searchAliases: ['wheelchair', 'assistance', 'reduced mobility'],
    terminal: TERMINAL,
    floor: 'Level 1',
    area: null,
    accessArea: 'unknown',
    position: null,
    floorPlanVersion: 'fra-t1-l1-2026-11-28',
    positionPrecision: 'area-only',
    officialMapUrl: 'https://map.frankfurt-airport.com/?v=map&a=t1&lv=1',
    sources: [{
      id: 'fra-airport-map',
      title: 'Development fixture - no-pin demo record',
      publisher: 'Comfortfly (not airport data)',
      url: 'https://www.frankfurt-airport.com/en/at-the-airport/orientation/airport-map.html',
      dateChecked: '2026-11-28',
      sourceUpdated: null,
    }],
    dateChecked: '2026-11-28',
    informationStatus: 'verified',
  },
];

/* ----------------------------------------------------------------- search */

function rebuildIndex() {
  byId.clear();
  state.places.forEach(function (place) { byId.set(place.id, place); });
}

function placesOnFloor(floor) {
  return state.places.filter(function (p) { return p.terminal === TERMINAL && p.floor === floor; });
}

function planeForFloor(floor) {
  return state.planes.find(function (p) { return p.floor === floor && p.terminal === TERMINAL; }) || null;
}

/** Gate-like names also match by their number: "gate b12" finds "Gate B12". */
function gateCode(place) {
  const match = /gate\s+([a-z])\s*(\d+)/i.exec(place.name || '');
  return match ? match[1].toUpperCase() + match[2] : '';
}
function searchableText(place) {
  const parts = [
    place.name,
    place.category,
    categoryLabel(place.category),
    place.area ? 'area ' + place.area : '',
    place.floor,
    place.terminal,
  ];
  if (Array.isArray(place.searchAliases)) {
    place.searchAliases.forEach(function (alias) { parts.push(alias); });
  }
  return searchTerms(parts.filter(Boolean).join(' '));
}

function filterPlaces(query) {
  const q = searchTerms(query);
  const pool = state.places.filter(function (p) { return p.terminal === TERMINAL; });
  if (!q) return pool;
  const compact = q.replace(/\s+/g, '');
  return pool.filter(function (p) {
    const code = gateCode(p) ? gateCode(p).toLowerCase() : '';
    if (code && (compact === code || compact === 'gate' + code)) return true;
    return searchableText(p).includes(q);
  });
}

/* ------------------------------------------------------------- view state */

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function clampScale(value) {
  return clamp(value, MIN_SCALE, MAX_SCALE);
}

function clampPan() {
  const t = state.transform;
  const limitX = (PLAN_W * t.scale) / 2;
  const limitY = (PLAN_H * t.scale) / 2;
  t.tx = clamp(t.tx, -limitX, limitX);
  t.ty = clamp(t.ty, -limitY, limitY);
}

function applyViewTransform() {
  if (state.layers && state.layers.world) {
    const t = state.transform;
    state.layers.world.setAttribute('transform', 'translate(' + t.tx + ' ' + t.ty + ') scale(' + t.scale + ')');
  }
}

function zoomByVb(factor, vbX, vbY) {
  const t = state.transform;
  const next = clampScale(t.scale * factor);
  if (next === t.scale) return;
  const ax = vbX === undefined ? 0 : vbX;
  const ay = vbY === undefined ? 0 : vbY;
  const fx = (ax - t.tx) / t.scale;
  const fy = (ay - t.ty) / t.scale;
  t.scale = next;
  t.tx = ax - fx * next;
  t.ty = ay - fy * next;
  clampPan();
  applyViewTransform();
  renderMarkers();
}

function clientToVb(clientX, clientY) {
  const rect = state.svg.getBoundingClientRect();
  const vb = state.svg.viewBox.baseVal;
  return {
    x: vb.x + ((clientX - rect.left) / Math.max(rect.width, 1)) * vb.width,
    y: vb.y + ((clientY - rect.top) / Math.max(rect.height, 1)) * vb.height,
  };
}

function zoomByClient(factor, clientX, clientY) {
  if (clientX === undefined) {
    zoomByVb(factor);
    return;
  }
  const p = clientToVb(clientX, clientY);
  zoomByVb(factor, p.x, p.y);
}

function panBy(dx, dy) {
  state.transform.tx += dx;
  state.transform.ty += dy;
  clampPan();
  applyViewTransform();
}

function fitFloor() {
  state.transform = { scale: 1, tx: 0, ty: 0 };
  applyViewTransform();
  renderMarkers();
}

function centerOnPlace(place) {
  const t = state.transform;
  if (t.scale < CLUSTER_AT_LABEL) t.scale = clampScale(CLUSTER_AT_LABEL);
  t.tx = -place.position.x * t.scale;
  t.ty = -place.position.y * t.scale;
  clampPan();
  applyViewTransform();
  renderMarkers();
}

/* ----------------------------------------------------------- board drawing */

const PLAN_W = 1600;
const PLAN_H = 560;
const CLUSTER_AT_LABEL = 1.9; /* scale at which individual names appear */
const CLUSTER_DISTANCE = 40; /* viewBox px between pins that get grouped */

function buildSchematic(parent) {
  const plan = svgEl('rect');
  plan.setAttribute('x', -PLAN_W / 2);
  plan.setAttribute('y', -PLAN_H / 2);
  plan.setAttribute('width', PLAN_W);
  plan.setAttribute('height', PLAN_H);
  plan.setAttribute('rx', 14);
  plan.setAttribute('class', 'map-plan-rect');
  parent.appendChild(plan);

  const piers = [['A', -450], ['B', 0], ['C', 450]];
  piers.forEach(function (entry) {
    const label = entry[0];
    const x = entry[1];
    const pier = svgEl('rect');
    pier.setAttribute('x', x - 110);
    pier.setAttribute('y', -230);
    pier.setAttribute('width', 220);
    pier.setAttribute('height', 460);
    pier.setAttribute('rx', 18);
    pier.setAttribute('class', 'map-pier');
    parent.appendChild(pier);
    const text = svgEl('text');
    text.setAttribute('x', x);
    text.setAttribute('y', -186);
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('class', 'map-area-label');
    text.textContent = label;
    parent.appendChild(text);
  });

  const spine = svgEl('line');
  spine.setAttribute('x1', -520);
  spine.setAttribute('y1', 190);
  spine.setAttribute('x2', 520);
  spine.setAttribute('y2', 190);
  spine.setAttribute('class', 'map-pier');
  parent.appendChild(spine);

  const levelTag = svgEl('text');
  levelTag.setAttribute('x', -PLAN_W / 2 + 20);
  levelTag.setAttribute('y', PLAN_H / 2 - 20);
  levelTag.setAttribute('class', 'map-level-tag');
  levelTag.textContent = TERMINAL + ' - ' + state.floor;
  parent.appendChild(levelTag);
}

function markerFor(place) {
  const scale = state.transform.scale;
  const shrink = clamp(1 / scale, 0.45, 1.4);
  const group = svgEl('g');
  group.setAttribute('class', 'map-marker map-cat-' + place.category);
  group.setAttribute('transform', 'translate(' + place.position.x + ' ' + place.position.y + ') scale(' + shrink + ')');
  group.setAttribute('role', 'button');
  group.setAttribute('tabindex', '0');
  group.setAttribute('aria-label', place.name + ', ' + place.floor);
  if (place.id === state.placeId) group.setAttribute('data-selected', 'true');

  const ring = svgEl('circle');
  ring.setAttribute('class', 'map-ring');
  ring.setAttribute('r', 18);
  group.appendChild(ring);

  const dot = svgEl('circle');
  dot.setAttribute('class', 'map-dot');
  dot.setAttribute('r', 12);
  group.appendChild(dot);

  const icon = svgEl('path');
  icon.setAttribute('class', 'map-icon');
  icon.setAttribute('d', CATEGORY_ICONS[place.category] || CATEGORY_ICONS.other);
  icon.setAttribute('transform', 'translate(-12 -12)');
  group.appendChild(icon);

  if (scale >= CLUSTER_AT_LABEL || place.id === state.placeId) {
    const label = svgEl('text');
    label.setAttribute('class', 'map-label');
    label.setAttribute('x', 0);
    label.setAttribute('y', 36);
    label.setAttribute('text-anchor', 'middle');
    label.textContent = place.name;
    group.appendChild(label);
  }

  group.addEventListener('click', function (event) {
    event.stopPropagation();
    if (!state.suppressClick) selectPlace(place.id);
  });
  group.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      selectPlace(place.id);
    }
  });
  return group;
}

function clusterFor(members) {
  let cx = 0;
  let cy = 0;
  members.forEach(function (m) { cx += m.position.x; cy += m.position.y; });
  cx = cx / members.length;
  cy = cy / members.length;
  const shrink = clamp(1 / state.transform.scale, 0.45, 1.4);
  const group = svgEl('g');
  group.setAttribute('class', 'map-cluster');
  group.setAttribute('transform', 'translate(' + cx + ' ' + cy + ') scale(' + shrink + ')');
  group.setAttribute('role', 'button');
  group.setAttribute('tabindex', '0');
  group.setAttribute('aria-label', 'Group of ' + members.length + ' places. Activate to zoom in and see them separately.');

  const dot = svgEl('circle');
  dot.setAttribute('class', 'map-cluster-dot');
  dot.setAttribute('r', 16);
  group.appendChild(dot);

  const count = svgEl('text');
  count.setAttribute('class', 'map-cluster-count');
  count.setAttribute('y', 6);
  count.textContent = String(members.length);
  group.appendChild(count);

  const label = svgEl('text');
  label.setAttribute('class', 'map-cluster-label');
  label.setAttribute('y', 38);
  label.textContent = members.length + ' places - zoom in';
  group.appendChild(label);

  const openCluster = function () {
    if (!state.suppressClick) zoomByClient(2.4);
  };
  group.addEventListener('click', function (event) {
    event.stopPropagation();
    openCluster();
  });
  group.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      zoomByVb(2.4);
    }
  });
  return group;
}

function renderMarkers() {
  const layer = state.layers && state.layers.markers;
  if (!layer) return;
  while (layer.firstChild) layer.removeChild(layer.firstChild);
  if (state.mode !== 'ready') return;

  const pins = placesOnFloor(state.floor).filter(function (p) { return p.position; });
  const threshold = CLUSTER_DISTANCE / state.transform.scale;
  const clusters = [];
  const singles = [];
  const used = new Array(pins.length).fill(false);
  for (let i = 0; i < pins.length; i += 1) {
    if (used[i]) continue;
    const bucket = [pins[i]];
    used[i] = true;
    for (let j = i + 1; j < pins.length; j += 1) {
      if (!used[j] && dist(pins[i].position, pins[j].position) < threshold) {
        bucket.push(pins[j]);
        used[j] = true;
      }
    }
    (bucket.length > 1 ? clusters : singles).push(bucket);
  }
  clusters.forEach(function (bucket) { layer.appendChild(clusterFor(bucket)); });
  singles.forEach(function (bucket) { layer.appendChild(markerFor(bucket[0])); });
}

/* ----------------------------------------------------------- interactions */

function bindPointer() {
  if (state.bound) return;
  state.bound = true;
  const svg = state.svg;
  const pointers = new Map();
  let pinchStart = null;
  let suppressNext = false;
  state.suppressClick = false;

  svg.addEventListener('click', function () {
    if (suppressNext) {
      suppressNext = false;
      state.suppressClick = true;
      window.setTimeout(function () { state.suppressClick = false; }, 0);
    }
  }, true);

  svg.addEventListener('pointerdown', function (event) {
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2) {
      const arr = Array.from(pointers.values());
      pinchStart = { dist: Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y), scale: state.transform.scale };
    }
    svg.setPointerCapture(event.pointerId);
  });

  svg.addEventListener('pointermove', function (event) {
    const start = pointers.get(event.pointerId);
    if (!start) return;
    if (pointers.size === 2 && pinchStart) {
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const arr = Array.from(pointers.values());
      const now = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
      if (pinchStart.dist > 0) {
        const next = clampScale(pinchStart.scale * (now / pinchStart.dist));
        const mid = clientToVb((arr[0].x + arr[1].x) / 2, (arr[0].y + arr[1].y) / 2);
        const t = state.transform;
        const fx = (mid.x - t.tx) / t.scale;
        const fy = (mid.y - t.ty) / t.scale;
        t.scale = next;
        t.tx = mid.x - fx * next;
        t.ty = mid.y - fy * next;
        clampPan();
        applyViewTransform();
        renderMarkers();
      }
      return;
    }
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) suppressNext = true;
    state.transform.tx += dx;
    state.transform.ty += dy;
    start.x = event.clientX;
    start.y = event.clientY;
    clampPan();
    applyViewTransform();
  });

  const release = function (event) {
    pointers.delete(event.pointerId);
    if (pointers.size < 2) pinchStart = null;
  };
  svg.addEventListener('pointerup', release);
  svg.addEventListener('pointercancel', release);

  svg.addEventListener('wheel', function (event) {
    event.preventDefault();
    zoomByClient(event.deltaY < 0 ? 1.35 : 1 / 1.35, event.clientX, event.clientY);
  }, { passive: false });

  svg.addEventListener('dblclick', function (event) {
    event.preventDefault();
    zoomByClient(1.6, event.clientX, event.clientY);
  });

  svg.addEventListener('keydown', function (event) {
    switch (event.key) {
      case 'ArrowLeft': event.preventDefault(); panBy(48, 0); break;
      case 'ArrowRight': event.preventDefault(); panBy(-48, 0); break;
      case 'ArrowUp': event.preventDefault(); panBy(0, 48); break;
      case 'ArrowDown': event.preventDefault(); panBy(0, -48); break;
      case '+': case '=': event.preventDefault(); zoomByVb(1.35); break;
      case '-': case '_': event.preventDefault(); zoomByVb(1 / 1.35); break;
      case '0': event.preventDefault(); fitFloor(); break;
      case 'Escape': event.preventDefault(); clearSelection(); break;
      default: break;
    }
  });
}

/* -------------------------------------------------------------- rendering */

function renderStatusLine() {
  const node = state.controls.status;
  while (node.firstChild) node.removeChild(node.firstChild);
  if (state.mode === 'loading') {
    node.textContent = 'Loading places...';
    return;
  }
  if (state.mode === 'error') {
    node.textContent = 'The place list could not be loaded.';
    return;
  }
  if (state.mode === 'empty') {
    node.textContent = 'The place guide is empty right now. You can still use every other part of Comfortfly.';
    return;
  }
  let total = 0;
  state.places.forEach(function (p) { if (p.terminal === TERMINAL) total += 1; });
  const onFloor = placesOnFloor(state.floor);
  const withPin = onFloor.filter(function (p) { return p.position; }).length;
  const plane = planeForFloor(state.floor);
  const planeNote = plane && plane.id ? ' Floor plan version ' + plane.id + '.' : '';
  if (state.fixtures) {
    node.textContent =
      'Development fixtures only: ' + onFloor.length + ' demo places on ' + state.floor +
      ', ' + withPin + ' of them with a demo pin. Not airport data.';
    return;
  }
  node.textContent =
    total + ' places in this guide, on both floors of Terminal 1. ' +
    withPin + ' with a confirmed pin on ' + state.floor + '.' + planeNote +
    ' This is not a complete list of the terminal.';
}

function resultMeta(place) {
  const parts = [place.terminal, place.floor];
  if (place.area) parts.push('Area ' + place.area);
  if (place.accessArea === 'public') parts.push('public area');
  if (place.accessArea === 'after-security') parts.push('after security');
  if (place.accessArea === 'before-security') parts.push('before security');
  if (!place.position) parts.push('no pin - use the official link');
  return parts.join(' \u00b7 ');
}

function renderResults() {
  const list = state.controls.results;
  while (list.firstChild) list.removeChild(list.firstChild);
  if (state.mode !== 'ready') return;

  const matches = filterPlaces(state.query);
  if (!matches.length) {
    const item = make('li', 'map-result-empty');
    item.textContent = 'No place matches that search. Try a shorter word, the gate code, or open the official map.';
    list.appendChild(item);
    return;
  }
  matches.slice(0, 80).forEach(function (place) {
    const item = make('li', 'map-result-item');
    const button = make('button', 'map-result-btn');
    button.type = 'button';
    button.setAttribute('aria-selected', place.id === state.placeId ? 'true' : 'false');
    button.appendChild(make('span', 'map-result-name', place.name));
    button.appendChild(make('span', 'map-result-meta', resultMeta(place)));
    // The official link is a sibling of the button, never a child. An <a> inside
    // a <button> is invalid markup: it appends "Official map" to the button's
    // accessible name so the row is announced as a link, and it adds a second
    // tab stop per row. Interactivity inside a button is not a styling problem.
    button.addEventListener('click', function () {
      selectPlace(place.id);
    });
    item.appendChild(button);
    const official = make('span', 'map-result-official');
    const link = make('a', null, 'Official map');
    link.href = place.officialMapUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label', 'Official map for ' + place.name);
    official.appendChild(link);
    item.appendChild(official);
    list.appendChild(item);
  });
  if (matches.length > 80) {
    const more = make('li', 'map-result-empty', (matches.length - 80) + ' more results - keep typing to narrow the list.');
    list.appendChild(more);
  }
}

function sourceLabel(source) {
  const parts = [];
  if (source.dateChecked) parts.push('checked ' + source.dateChecked);
  if (source.sourceUpdated) parts.push('source updated ' + source.sourceUpdated);
  return parts.length ? ' (' + parts.join(', ') + ')' : '';
}

function renderDetails() {
  const card = state.controls.details;
  while (card.firstChild) card.removeChild(card.firstChild);
  const place = state.placeId ? byId.get(state.placeId) : null;
  if (!place) {
    card.hidden = true;
    return;
  }
  card.hidden = false;
  card.setAttribute('tabindex', '-1');

  card.appendChild(make('h3', null, place.name));
  card.appendChild(make('p', 'map-details-meta', resultMeta(place) + ' \u00b7 ' + categoryLabel(place.category)));

  let positionText;
  if (place.position) {
    if (place.positionPrecision === 'verified-pin') {
      positionText = 'Position: confirmed pin on the official map drawing.';
    } else if (place.positionPrecision === 'area-only') {
      positionText = 'Position: area level only, no confirmed pin.';
    } else {
      positionText = 'Position precision unknown - treat the pin as approximate.';
    }
  } else {
    positionText = 'No confirmed position on the floor plan, so the map draws no pin. Use the official map link below.';
  }
  card.appendChild(make('p', 'map-details-position', positionText));

  const access = place.accessArea === 'unknown'
    ? 'Access: not documented by the sources.'
    : 'Access: ' + place.accessArea + '.';
  card.appendChild(make('p', 'map-details-access', access));

  if (place.informationStatus && place.informationStatus !== 'verified') {
    const status = make('p', 'map-details-status', 'Status: ' + place.informationStatus + '.');
    if (place.statusDetail) status.textContent += ' ' + place.statusDetail;
    card.appendChild(status);
  }

  if (Array.isArray(place.sources) && place.sources.length) {
    const list = make('ul', 'map-details-sources');
    place.sources.forEach(function (source) {
      const item = make('li');
      const link = make('a', null, source.title || source.url);
      link.href = source.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      item.appendChild(link);
      item.appendChild(document.createTextNode(sourceLabel(source)));
      list.appendChild(item);
    });
    card.appendChild(list);
  }

  const official = make('a', 'map-details-official', 'Open on the official airport map');
  official.href = place.officialMapUrl;
  official.target = '_blank';
  official.rel = 'noopener noreferrer';
  card.appendChild(official);

  const clear = make('button', 'map-clear-btn', 'Clear selection');
  clear.type = 'button';
  clear.addEventListener('click', function () { clearSelection(); });
  card.appendChild(clear);
}

function renderMessage() {
  const message = state.controls.message;
  while (message.firstChild) message.removeChild(message.firstChild);
  const ready = state.mode === 'ready';
  state.controls.canvas.hidden = !ready;
  message.hidden = ready;
  if (ready) return;

  if (state.mode === 'loading') {
    message.appendChild(make('p', null, 'Loading the place guide...'));
  } else if (state.mode === 'error') {
    message.appendChild(make('p', null, 'The place list could not be loaded. Everything else in Comfortfly still works.'));
    const retry = make('button', 'map-retry', 'Try again');
    retry.type = 'button';
    retry.addEventListener('click', function () { boot(); });
    message.appendChild(retry);
    const p = make('p');
    const official = make('a', null, 'Open the official Frankfurt Airport map instead');
    official.href = 'https://map.frankfurt-airport.com/?v=map&a=t1';
    official.target = '_blank';
    official.rel = 'noopener noreferrer';
    p.appendChild(official);
    message.appendChild(p);
  } else if (state.mode === 'empty') {
    message.appendChild(make('p', null, 'No places are published for this map yet. The rest of Comfortfly still works, and the official airport map is linked below.'));
    const p = make('p');
    const official = make('a', null, 'Open the official Frankfurt Airport map');
    official.href = 'https://map.frankfurt-airport.com/?v=map&a=t1';
    official.target = '_blank';
    official.rel = 'noopener noreferrer';
    p.appendChild(official);
    message.appendChild(p);
  }
}

function render() {
  renderStatusLine();
  renderResults();
  renderDetails();
  renderMessage();

  state.controls.fixturesTag.hidden = state.fixtures !== true;

  FLOORS.forEach(function (floor) {
    const button = state.controls.floorButtons.get(floor);
    if (button) button.setAttribute('aria-pressed', state.floor === floor ? 'true' : 'false');
  });
  if (state.layers && state.layers.levelTag) {
    state.layers.levelTag.textContent = TERMINAL + ' - ' + state.floor;
  }
  if (state.svg) {
    state.svg.setAttribute(
      'aria-label',
      'Schematic plan, ' + TERMINAL + ' ' + state.floor +
      '. Use the arrow keys to pan, plus and minus to zoom, and 0 to fit the floor.'
    );
  }
  renderMarkers();
}

/* ------------------------------------------------------------- public API */

function showFloor(floor) {
  const next = FLOORS.indexOf(floor) !== -1 ? floor : DEFAULT_FLOOR;
  const changed = state.floor !== next;
  state.floor = next;
  fitFloor();
  render();
  if (changed) {
    announce(next + ' shown.');
    writeUrl();
  }
}

function selectPlace(placeId) {
  const place = placeId ? byId.get(placeId) : null;
  if (!place) {
    if (placeId) announce('That place is not in the guide.');
    return;
  }
  state.placeId = place.id;
  const floorChanged = place.floor !== state.floor;
  state.floor = place.floor;
  place.position ? centerOnPlace(place) : fitFloor();
  render();
  writeUrl();
  const suffix = floorChanged ? ' - the floor was switched for you' : '';
  const noPin = place.position ? '' : ' - no pin available, see the details card';
  announce(place.name + ', ' + place.floor + suffix + noPin);
  if (state.controls.details && !state.controls.details.hidden) {
    state.controls.details.focus();
  }
  if (state.onSelect) state.onSelect(place);
}

function clearSelection() {
  state.placeId = null;
  render();
  writeUrl();
  if (state.controls.search) state.controls.search.focus();
}

function getState() {
  return { floor: state.floor, placeId: state.placeId };
}

/* -------------------------------------------------------------------- DOM */

function buildDom() {
  const root = make('section', 'map-root');
  root.setAttribute('aria-label', 'Terminal 1 map');

  const toolbar = make('div', 'map-toolbar');
  const searchWrap = make('div', 'map-search');
  const searchLabel = make('label', 'map-search-label', 'Search places on both floors');
  searchLabel.htmlFor = 'map-search-input';
  const searchInput = make('input');
  searchInput.type = 'search';
  searchInput.id = 'map-search-input';
  searchInput.placeholder = 'Name, category, area or gate, e.g. pharmacy or B12';
  searchInput.autocomplete = 'off';
  searchInput.addEventListener('input', function () {
    state.query = searchInput.value;
    renderResults();
  });
  searchWrap.appendChild(searchLabel);
  searchWrap.appendChild(searchInput);
  toolbar.appendChild(searchWrap);

  const floorSwitch = make('div', 'map-floor-switch');
  floorSwitch.setAttribute('role', 'group');
  floorSwitch.setAttribute('aria-label', 'Choose floor');
  const floorButtons = new Map();
  FLOORS.forEach(function (floor) {
    const button = make('button', 'map-floor-btn', floor);
    button.type = 'button';
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', function () { showFloor(floor); });
    floorButtons.set(floor, button);
    floorSwitch.appendChild(button);
  });
  toolbar.appendChild(floorSwitch);
  root.appendChild(toolbar);

  const status = make('p', 'map-status');
  root.appendChild(status);

  const fixturesTag = make('p', 'map-fixtures-tag', FIXTURE_TAG);
  fixturesTag.hidden = true;
  root.appendChild(fixturesTag);

  const layout = make('div', 'map-layout');
  const boardWrap = make('div', 'map-board-wrap');
  const canvas = make('div', 'map-canvas');

  const svg = svgEl('svg');
  svg.setAttribute('viewBox', '-800 -280 1600 560');
  svg.setAttribute('role', 'application');
  svg.setAttribute('tabindex', '0');
  svg.setAttribute('class', 'map-svg');

  const world = svgEl('g');
  world.setAttribute('class', 'map-world');
  const markers = svgEl('g');
  markers.setAttribute('class', 'map-markers');
  buildSchematic(world);
  world.appendChild(markers);
  svg.appendChild(world);
  canvas.appendChild(svg);

  const zoomStack = make('div', 'map-zoom');
  const zoomIn = make('button', 'map-zoom-btn', '+');
  zoomIn.type = 'button';
  zoomIn.setAttribute('aria-label', 'Zoom in');
  zoomIn.addEventListener('click', function () { zoomByVb(1.35); });
  const zoomOut = make('button', 'map-zoom-btn', String.fromCharCode(8722));
  zoomOut.type = 'button';
  zoomOut.setAttribute('aria-label', 'Zoom out');
  zoomOut.addEventListener('click', function () { zoomByVb(1 / 1.35); });
  const fitButton = make('button', 'map-zoom-btn', String.fromCharCode(10530));
  fitButton.type = 'button';
  fitButton.setAttribute('aria-label', 'Fit floor');
  fitButton.addEventListener('click', function () { fitFloor(); });
  zoomStack.appendChild(zoomIn);
  zoomStack.appendChild(zoomOut);
  zoomStack.appendChild(fitButton);
  canvas.appendChild(zoomStack);
  boardWrap.appendChild(canvas);

  boardWrap.appendChild(make(
    'p',
    'map-note',
    'Simplified plan drawn by Comfortfly. Not to scale. The official map is authoritative.'
  ));
  layout.appendChild(boardWrap);

  const side = make('div', 'map-side');
  const results = make('ul', 'map-results');
  results.setAttribute('aria-label', 'Search results');
  side.appendChild(results);
  const details = make('div', 'map-details');
  details.hidden = true;
  side.appendChild(details);
  layout.appendChild(side);
  root.appendChild(layout);

  const message = make('div', 'map-message');
  message.hidden = true;
  root.appendChild(message);

  state.root = root;
  state.svg = svg;
  state.layers = { world: world, markers: markers, levelTag: levelTagFrom(world) };
  state.controls = {
    search: searchInput,
    floorButtons: floorButtons,
    status: status,
    fixturesTag: fixturesTag,
    results: results,
    details: details,
    message: message,
    canvas: canvas
  };
  return root;
}

function levelTagFrom(world) {
  let tag = null;
  world.childNodes.forEach(function (node) {
    if (node.namespaceURI === 'http://www.w3.org/2000/svg' &&
        node.getAttribute && node.getAttribute('class') === 'map-level-tag') {
      tag = node;
    }
  });
  return tag;
}

/* ------------------------------------------------------------------- boot */

async function boot() {
  state.mode = 'loading';
  render();
  try {
    const response = await fetch('/api/places', { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const payload = await response.json();
    state.places = Array.isArray(payload.places) ? payload.places : [];
    state.planes = Array.isArray(payload.planes) ? payload.planes : [];
    state.fixtures = false;
    state.mode = state.places.length ? 'ready' : 'empty';
  } catch (error) {
    state.mode = 'error';
  }
  rebuildIndex();
  const parsed = readUrl();
  const place = parsed.placeId ? byId.get(parsed.placeId) : null;
  state.placeId = place ? place.id : null;
  state.floor = parsed.floor || (place ? place.floor : DEFAULT_FLOOR);
  fitFloor();
  render();
  writeUrl();
}

/* ------------------------------------------------------------------- init */

export function initMap(options) {
  const mount = options && options.mount;
  try {
    if (!mount) return null;
    state.onSelect = options && typeof options.onSelect === 'function' ? options.onSelect : null;
    state.fixtures = options && options.fixtures === true;

    if (state.fixtures) {
      state.places = FIXTURES;
      state.planes = [
        { id: 'fra-t1-l1-2026-11-28', terminal: TERMINAL, floor: 'Level 1', sourceUrl: 'https://map.frankfurt-airport.com/?v=map&a=t1&lv=1' },
        { id: 'fra-t1-l2-2026-11-28', terminal: TERMINAL, floor: 'Level 2', sourceUrl: 'https://map.frankfurt-airport.com/?v=map&a=t1&lv=2' },
      ];
      state.mode = 'ready';
    } else if (options && Array.isArray(options.places) && options.places.length) {
      state.places = options.places;
      state.planes = options && Array.isArray(options.planes) ? options.planes : [];
      state.mode = 'ready';
    } else {
      state.mode = 'loading';
    }

    if (!state.root || state.root.parentNode !== mount) {
      state.bound = false;
      mount.replaceChildren(buildDom());
    }

    bindPointer();
    rebuildIndex();

    const parsed = readUrl();
    if (parsed.floor) state.floor = parsed.floor;

    if (state.mode === 'loading') {
      boot();
    } else {
      const place = parsed.placeId ? byId.get(parsed.placeId) : null;
      state.placeId = place ? place.id : null;
      if (place) state.floor = place.floor;
      fitFloor();
      render();
      writeUrl();
    }

    window.addEventListener('popstate', onHashChange);
    window.addEventListener('hashchange', onHashChange);
    state.initialised = true;
    return state.root;
  } catch (error) {
    state.mode = 'error';
    if (typeof console !== 'undefined' && console.error) {
      console.error('map: init failed', error);
    }
    try {
      if (state.controls) renderMessage();
    } catch (renderError) {
      /* stay quiet; the rest of Comfortfly keeps working */
    }
    return null;
  }
}

export { showFloor, selectPlace, getState };
