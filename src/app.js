import { matchQuestion, suggestions } from '/matcher.js';

// Profile is an optional extra, so it is loaded with a dynamic import rather
// than a static one. A static import is all-or-nothing: if /profile.js 404s,
// the browser never executes this module at all, and the departure board and
// every button die with it. The field app can run without Profile; it cannot
// run without this file, so a missing Profile degrades instead of blanking
// the page.
const profileModule = await import('/profile.js').catch(() => null);
const { initProfile, openProfile, closeProfile } = profileModule ?? {};

// The save rules are a separate module with the same rule: load it dynamically
// and degrade, because the board and every other button must survive it being
// absent. Without it nothing is saveable, which is the honest default.
const savedModule = await import('/savedAnswers.js').catch(() => null);
const isSaveable = savedModule?.isSaveable ?? (() => false);

// The map is optional in the same way and for the same reason. It is the
// heaviest module in the app and the newest, so it is the most likely to be
// missing or broken - and if importing it could take the page down, a map
// defect would take the departure board with it. With the map absent the
// "Show on map" control still opens the directory details and the official
// airport map link, which is honest and useful; it just cannot draw a canvas.
const mapModule = await import('/map.js').catch(() => null);

const state = { cards: new Map(), intents: null, flights: null, activeFixture: null };

const OFFICIAL_BOARD_URL = 'https://www.frankfurt-airport.com/en/flights-and-transfer/departures.html';

const el = (id) => document.getElementById(id);
const live = el('live-region');

/** Tiny builder: all answer text is inserted as text nodes, never as HTML. */
function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'dataset') {
      // Plain attribute objects are expected here; a nested object would be
      // coerced to "[object Object]" by setAttribute, silently dropping the
      // hook CSS relies on.
      for (const [dataKey, dataValue] of Object.entries(value)) {
        if (dataValue === null || dataValue === undefined || dataValue === false) continue;
        node.dataset[dataKey] = String(dataValue);
      }
    } else node.setAttribute(key, value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return node;
}

/** Renders **bold** runs without ever parsing HTML. */
function richText(text) {
  return String(text)
    .split(/(\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((part) => (part.startsWith('**') && part.endsWith('**')
      ? h('strong', { text: part.slice(2, -2) })
      : part));
}

const STATUS_LABEL = {
  verified: 'Verified against an official source',
  uncertain: 'Uncertain - check before relying on it',
  outdated: 'Possibly outdated',
  unavailable: 'Not available',
  simulated: 'Simulated - not real data',
};

const STATUS_HELP = {
  verified: 'A person read the cited official page on the date shown and confirmed the wording.',
  uncertain: 'The source is archived, incomplete or conflicting, so treat the detail as unconfirmed.',
  outdated: 'The publisher updated the page after the detail was written, or the detail has expired.',
  unavailable: 'The airport cannot supply this reliably today, so no answer is invented.',
  simulated: 'Invented demo data used only to show how the interface handles gaps.',
};

// Decline wording is shared verbatim by the main page, the view panels and the
// chat panel so the surfaces can never drift apart.
const DECLINE_TEXT = {
  missingCard: {
    title: 'That topic is listed but has no verified answer yet',
    body: 'The prototype routes this question to an answer that was not loaded, so it shows nothing rather than a guess.',
  },
  ambiguous: {
    title: 'That question could mean more than one thing',
  },
  ambiguousBody: (labels) => `Your wording matched ${labels} equally well, so the prototype will not pick for you. Which one did you mean?`,
  outOfScopeTitle: (label) => `Not answered: ${label}`,
  noMatch: {
    title: 'This prototype does not have a verified answer for that',
    body: 'Nothing matched a topic that has been checked against an official source. Rather than improvise, it stops here. Try one of the example questions, or ask a staffed Service Point.',
  },
};

const CANCELLATION_HANDOFF = 'Related: this prototype also documents what care a delay triggers, using the same source.';

const SERVICE_POINT_NEXT = 'The most reliable next step at the airport is a staffed Service Point in Terminal 1, Area B, Level 2, open daily 06:00-22:00.';

function sourceList(sources) {
  return h('ul', { class: 'source-list' }, sources.map((source) => h('li', {},
    h('a', { href: source.url, target: '_blank', rel: 'noopener noreferrer', text: source.title }),
    h('span', { class: 'publisher', text: ` - ${source.publisher}` }),
    h('span', { class: 'meta-line', text: [
      `Checked ${source.dateChecked}`,
      source.sourceUpdated
        ? `Publisher update ${source.sourceUpdated} (${source.sourceUpdatedBasis === 'sitemap-lastmod' ? 'sitemap' : source.sourceUpdatedBasis})`
        : 'Publisher update date not stated',
    ].join(' \u00b7 ') }),
  )));
}

function section(title, ...body) {
  return h('section', { class: 'card-section' }, h('h3', { text: title }), ...body);
}

/**
 * Moves keyboard focus to the freshly rendered answer so a screen-reader or
 * keyboard user is taken to the result instead of being left at the input.
 * A plain <article> is not focusable, so the card is given tabindex="-1",
 * focused, then the tabindex is removed so it does not linger in tab order.
 */
function focusResult(container) {
  const target = container.querySelector('.answer-card, .decline-card');
  if (!target) return;
  target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: false });
  target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
}

/**
 * The "Save answer" control.
 *
 * Lives inside the shared renderer, so the identical control appears in
 * Services, Help and chat without a second implementation. It is a toggle:
 * pressing it once saves, pressing it again removes, and the label says which
 * state the answer is in rather than which action pressing it would take -
 * "Saved" is a statement, "Save answer" is the offer.
 */
function saveControl(card) {
  const profile = profileModule;
  // Saving is a Profile feature, so the control only exists when Profile does.
  // Without the module the button would be a promise the app cannot keep.
  if (!profile || typeof profile.toggleSavedAnswer !== 'function') return null;

  const saved = typeof profile.isAnswerSaved === 'function' && profile.isAnswerSaved(card.id);
  // The class is .pf- prefixed because the saved-answers feature, and the
  // stylesheet that goes with it, are owned by the Profile module.
  const button = h('button', {
    type: 'button',
    class: saved ? 'pf-save-answer is-saved' : 'pf-save-answer',
    'aria-pressed': String(saved),
    dataset: { saveAnswer: card.id },
    text: saved ? 'Saved' : 'Save answer',
  });

  button.addEventListener('click', () => {
    if (typeof profile.toggleSavedAnswer !== 'function') return;
    const result = profile.toggleSavedAnswer(card);
    if (result.changed) {
      button.textContent = result.saved ? 'Saved' : 'Save answer';
      button.setAttribute('aria-pressed', String(result.saved));
      button.classList.toggle('is-saved', result.saved);
    }
    live.textContent = result.message;
  });

  return button;
}

function renderAnswer(card, options = {}) {
  const fragment = document.createDocumentFragment();
  const status = card.informationStatus;

  // Flight status, gates and boarding times change too quickly to be worth
  // keeping, so those answers offer no save control at all. `isSaveable` holds
  // that rule; the renderer only asks.
  const control = isSaveable(card) ? saveControl(card) : null;

  // "Show on map" appears only when the answer names places that exist in the
  // directory. An answer about a rule rather than a building gets nothing,
  // which is most of them.
  const placeControl = mapControl(card, options.from ?? 'services');

  fragment.append(h('article', { class: 'answer-card', dataset: { status } },
    h('header', { class: 'card-head' },
      h('p', { class: 'card-question', text: card.question }),
      h('p', { class: `status status-${status}` },
        h('span', { text: STATUS_LABEL[status] ?? status }),
        h('span', { class: 'status-help', text: STATUS_HELP[status] ?? '' }),
      ),
    ),
    h('p', { class: 'card-answer' }, richText(card.answer)),
    card.statusDetail ? h('p', { class: 'status-detail' }, h('strong', { text: 'Why this status: ' }), card.statusDetail) : null,
    control ?? null,
    placeControl ? h('div', { class: 'place-control' }, placeControl) : null,
  ));

  if (card.variants?.length) {
    fragment.append(section('Where and when',
      h('ul', { class: 'variant-list' }, card.variants.map((variant) => h('li',
        { class: variant.recommended ? 'variant is-recommended' : 'variant' },
        h('p', { class: 'variant-label' },
          variant.recommended ? h('span', { class: 'pill pill-pick', text: 'Start here' }) : null,
          variant.label),
        h('p', { class: 'variant-detail', text: variant.detail }),
      )))));
  }

  fragment.append(section('Do this next',
    h('p', { class: 'next-step', text: card.nextStep })));

  if (card.conditions?.length) {
    fragment.append(section('Conditions and limits',
      h('ul', { class: 'conditions' }, card.conditions.map((c) => h('li', { text: c })))));
  }

  const sourcesBody = [sourceList(card.sources)];
  if (card.verificationRoute) {
    sourcesBody.push(h('p', { class: 'verify-line' },
      h('span', { text: 'Verify yourself: ' }),
      h('a', {
        href: card.verificationRoute.url,
        target: '_blank',
        rel: 'noopener noreferrer',
        text: card.verificationRoute.label,
      }),
      card.verificationRoute.note ? h('span', { class: 'verify-note', text: ` ${card.verificationRoute.note}` }) : null));
  }

  if (options.collapseSources) {
    // The chat keeps the same sources one click away instead of dropping them.
    const toggle = h('button', { type: 'button', class: 'disclosure-toggle', 'aria-expanded': 'false', text: 'Show sources' });
    const body = h('div', { hidden: true }, section('Sources', ...sourcesBody));
    toggle.addEventListener('click', () => {
      const willShow = body.hidden;
      body.hidden = !willShow;
      toggle.setAttribute('aria-expanded', String(willShow));
      toggle.textContent = willShow ? 'Hide sources' : 'Show sources';
    });
    fragment.append(toggle, body);
  } else {
    fragment.append(section('Sources', ...sourcesBody));
  }

  return fragment;
}

function buildDecline({ title, body, extra }) {
  return h('article', { class: 'decline-card' },
    h('h2', { text: title }),
    h('p', { text: body }),
    extra ?? null,
    h('p', { class: 'decline-next', text: SERVICE_POINT_NEXT }),
    h('p', { class: 'decline-source' },
      h('a', {
        href: 'https://www.frankfurt-airport.com/en/locations/i/informationsschalter/service-point-t1.html',
        target: '_blank',
        rel: 'noopener noreferrer',
        text: 'Fraport: Service Point, Terminal 1, Area B, Level 2',
      }),
      h('span', { class: 'publisher', text: ' - Fraport AG, checked 2026-11-28, page updated 2026-10-23' }),
    ));
}

function candidateButtons(onPick) {
  return (match) => match.candidates.map((candidate) => {
    const intent = state.intents.intents.find((i) => i.id === candidate.id);
    const button = h('button', {
      type: 'button',
      class: 'chip',
      text: intent?.exampleQuestions?.[0] ?? candidate.label,
    });
    button.addEventListener('click', () => onPick(button.textContent));
    return button;
  });
}

/* ---------- map: directory, place details and "Show on map" ----------
   A place is always identified by its stable id from data/places/*.json. The
   answer cards carry those ids in `placeIds`; nothing here derives a place id
   from a name, so editing a place's name cannot break a saved answer.

   The honesty rules this section enforces:
   - a control appears only for ids that resolve to a real record, so a broken
     reference is silence rather than a button that goes nowhere;
   - nothing draws a pin. No record in this release has a verified position, so
     every detail view leads to the official airport map instead; the pin branch
     exists for the day positions are cleared, and is disabled for every
     positionPrecision this build can see;
   - when a question matches several places the passenger chooses, and each
     choice states its floor and area, because that is the only thing that
     tells two branches of the same shop apart. */

const PLACES_PER_PAGE = 12;

const mapState = {
  places: new Map(), // id -> record
  all: [],
  planes: [],
  notice: '',
  loaded: false,
  failed: false,
  floorFilter: 'all',
  query: '',
  shown: PLACES_PER_PAGE,
  moduleUp: false, // Agent 2's map booted; the fallback directory stays hidden
  selectedId: null,
  selectedQuestion: null,
  selectedCardId: null,
  // Where a "Show on map" click came from, so Back can put it all back:
  // { view, cardId, question, scrollY, control } | null
  returnTo: null,
};

async function loadPlaceDirectory() {
  try {
    const response = await fetch('/api/places');
    if (!response.ok) throw new Error(`places request failed (${response.status})`);
    const body = await response.json();
    mapState.all = Array.isArray(body.places) ? body.places : [];
    for (const place of mapState.all) mapState.places.set(place.id, place);
    mapState.planes = Array.isArray(body.planes) ? body.planes : [];
    mapState.notice = typeof body.notice === 'string' ? body.notice : '';
    mapState.loaded = true;
  } catch {
    // A missing directory must not stop Departures, Help, Profile or chat. The
    // Map view states the failure; "Show on map" falls back to the official link.
    mapState.failed = true;
  }
}

/** "Terminal 1, Level 2, Area B" - only the parts a source actually states. */
function whereLine(place) {
  const parts = [place.terminal, place.floor];
  if (place.area) parts.push(`Area ${place.area}`);
  return parts.filter(Boolean).join(', ');
}

const PRECISION_NOTE = {
  'area-only': 'The official map places this in the area named above, but publishes no usable position for it, so this release shows no pin. Open the official map to walk the last part.',
  'position-withheld': 'This place is on the floor named above, but its position is not included in this release, so no pin is shown. Open the official map to find it.',
  unknown: 'This release does not know where on the floor this place is, so no pin is shown. Open the official map to find it.',
};

const PLACE_STATUS_LABEL = {
  uncertain: 'Sources disagree',
  outdated: 'Possibly outdated',
  unavailable: 'Not available',
};

function officialMapLink(place, label) {
  if (!place.officialMapUrl) return null;
  return h('a', {
    class: 'link-button',
    href: place.officialMapUrl,
    target: '_blank',
    rel: 'noopener noreferrer',
    text: label ?? `Open ${place.name} on the official airport map`,
  });
}

/** The generic official map, for when a record has no per-place deep link. */
const OFFICIAL_MAP_URL = 'https://map.frankfurt-airport.com/?v=map&a=t1&lv=1';

/**
 * One row in a place list. It is a button because selecting it changes the
 * detail card above; selection is announced with aria-current.
 */
function placeRow(place, { current = false } = {}) {
  const row = h('button', {
    type: 'button',
    class: 'place-row',
    'aria-current': current ? 'true' : null,
    dataset: { placeId: place.id },
  },
  h('span', { class: 'place-name', text: place.name }),
  h('span', { class: 'place-where', text: whereLine(place) }),
  place.positionPrecision === 'area-only' || place.positionPrecision === 'position-withheld'
    ? h('span', { class: 'place-flag', text: 'Area known, no pin' })
    : null);

  row.addEventListener('click', () => selectPlace(place.id));
  return row;
}

/** The place list, filtered by the search box and the floor buttons. */
function renderDirectory() {
  const list = el('map-places');
  const count = el('map-directory-count');
  if (!list) return;

  if (!mapState.loaded) {
    list.replaceChildren();
    if (count) {
      count.textContent = mapState.failed
        ? 'The place directory could not be loaded from the server.'
        : 'Loading places...';
    }
    return;
  }

  const query = mapState.query.trim().toLowerCase();
  const matched = mapState.all.filter((place) => {
    if (mapState.floorFilter !== 'all' && place.floor !== mapState.floorFilter) return false;
    if (!query) return true;
    const haystack = [place.name, place.id, place.category, place.area, ...(place.searchAliases ?? [])]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(query);
  });

  const visible = matched.slice(0, mapState.shown);
  list.replaceChildren(...visible.map((place) => placeRow(place, {
    current: place.id === mapState.selectedId,
  })));

  if (count) {
    const total = matched.length;
    count.textContent = total === 0
      ? `No place in this release matches "${mapState.query}". Try a shorter word, or search the official airport map.`
      : `Showing ${visible.length} of ${total} ${total === 1 ? 'place' : 'places'}${mapState.floorFilter === 'all' ? '' : ` on ${mapState.floorFilter}`}. Every place links to the official airport map instead of a pin.`;
  }

  const more = el('map-more');
  if (more) more.hidden = matched.length <= mapState.shown;

  if (matched.length === 0 && mapState.query.trim()) {
    list.append(h('p', { class: 'place-where' },
      h('a', { href: OFFICIAL_MAP_URL, target: '_blank', rel: 'noopener noreferrer', text: 'Search the official Frankfurt Airport map' })));
  }
}

/** The "where this is" card above the list. Never renders a pin. */
function renderDetail() {
  const detail = el('map-detail');
  if (!detail) return;

  const place = mapState.selectedId ? mapState.places.get(mapState.selectedId) : null;
  if (!place) {
    detail.hidden = true;
    detail.replaceChildren();
    return;
  }

  detail.hidden = false;
  const note = PRECISION_NOTE[place.positionPrecision] ?? PRECISION_NOTE.unknown;
  const source = (place.sources ?? []).find((entry) => entry.url) ?? null;

  detail.replaceChildren(
    h('h3', { text: place.name }),
    h('p', { class: 'where-line', text: whereLine(place) }),
    h('p', { class: 'precision-note', text: note }),
    // A record whose own source contradicts itself has to say so here, or the
    // passenger only ever sees the confident-looking location line above.
    place.informationStatus && place.informationStatus !== 'verified'
      ? h('p', { class: 'place-status' },
        h('span', { class: 'place-status-tag', text: PLACE_STATUS_LABEL[place.informationStatus] ?? 'Unconfirmed' }),
        h('span', { text: ` ${place.statusDetail ?? 'The sources for this place disagree.'}` }))
      : null,
    h('dl', {},
      h('dt', { text: 'Category' }), h('dd', { text: place.category?.replace(/-/g, ' ') ?? 'Not stated' }),
      h('dt', { text: 'Before or after security' }),
      h('dd', { text: place.accessArea && place.accessArea !== 'unknown'
        ? `${place.accessArea} area`
        : 'Not stated by the source' }),
      h('dt', { text: 'Position in this release' }),
      h('dd', { text: place.positionPrecision === 'verified-pin' ? 'Verified pin' : 'Not shown - area only' }),
    ),
    source
      ? h('p', { class: 'place-where' },
        h('span', { text: 'Source: ' }),
        h('a', { href: source.url, target: '_blank', rel: 'noopener noreferrer', text: source.title }),
        h('span', { text: ` - ${source.publisher}, checked ${source.dateChecked}${source.sourceUpdated ? `, page updated ${source.sourceUpdated}` : ', page update date not stated'}` }))
      : h('p', { class: 'place-where', text: 'Source: this record names none, which is a defect.' }),
    h('p', { class: 'detail-actions' },
      officialMapLink(place) ?? h('a', {
        class: 'link-button',
        href: OFFICIAL_MAP_URL,
        target: '_blank',
        rel: 'noopener noreferrer',
        text: 'Open the official Frankfurt Airport map',
      }),
      h('button', {
        type: 'button',
        class: 'link-button',
        text: 'Back to the place list',
      }),
    ),
  );

  detail.querySelector('.detail-actions button').addEventListener('click', () => {
    mapState.selectedId = null;
    renderDetail();
    renderDirectory();
    el('map-directory-heading')?.scrollIntoView({ block: 'start', behavior: 'auto' });
  });

  // Agent 2's module, when present, is told which place is selected. It may
  // switch floor and highlight; it may not invent coordinates, and this call is
  // guarded so a broken module cannot take the detail card down with it.
  if (typeof mapModule?.selectPlace === 'function') {
    try {
      mapModule.selectPlace(place.id);
    } catch {
      live.textContent = 'The map view is unavailable, and the place details still work.';
    }
  }
}

/** Select a place by id: details, directory highlight, floor sync. */
function selectPlace(placeId) {
  if (!mapState.places.has(placeId)) return false;
  mapState.selectedId = placeId;
  renderDetail();
  renderDirectory();
  return true;
}

/**
 * The "Show on map" control for an answer, or null when the answer names no
 * place this build can open. Returning null is the normal case and the honest
 * one: most answers are about rules, not buildings.
 */
function mapControl(card, from) {
  const ids = Array.isArray(card.placeIds) ? card.placeIds : [];
  if (ids.length === 0) return null;

  // While the directory is still loading, or after it failed, the count is
  // unknown. Rather than guess, fall back to the official map, which is the
  // verification route the answer already cites.
  if (!mapState.loaded) {
    return h('a', {
      class: 'link-button',
      href: OFFICIAL_MAP_URL,
      target: '_blank',
      rel: 'noopener noreferrer',
      text: 'Open the official airport map',
    });
  }

  const known = ids.filter((id) => mapState.places.has(id));
  if (known.length === 0) return null;

  if (known.length === 1) {
    const place = mapState.places.get(known[0]);
    const button = h('button', {
      type: 'button',
      class: 'link-button',
      text: `Show on map: ${place.name}`,
    });
    button.addEventListener('click', () => openPlace(known[0], { from, control: button }));
    return button;
  }

  // Several places. Show the choice rather than picking one: the passenger is
  // the only one who knows which pharmacy they are standing nearest.
  const list = h('ul', { class: 'map-choice-list' }, known.map((id) => {
    const place = mapState.places.get(id);
    const row = h('button', {
      type: 'button',
      class: 'place-row',
      dataset: { placeId: id },
    },
    h('span', { class: 'place-name', text: place.name }),
    h('span', { class: 'place-where', text: whereLine(place) }));
    row.addEventListener('click', () => openPlace(id, { from, control: row }));
    return h('li', {}, row);
  }));

  return h('div', { class: 'map-choice' },
    h('p', { class: 'map-choice-head', text: `${known.length} places match this answer - which one do you want?` }),
    list);
}

/**
 * openPlace - the single entry point for every "Show on map".
 *
 * Remembers the view, the answer and the scroll position so returning puts the
 * passenger back exactly where they were, then hands the id to the map module.
 */
function openPlace(placeId, { from = 'search', control = null } = {}) {
  const place = mapState.places.get(placeId);
  if (!place) {
    live.textContent = 'That place is no longer in this release of the guide, so nothing was opened.';
    return false;
  }

  // Record where the passenger came from, including whether the chat was open
  // and whether the answer was open inside Profile, so Back puts all of it back.
  mapState.returnTo = {
    view: activeView,
    question: mapState.selectedQuestion,
    cardId: mapState.selectedCardId,
    from,
    scrollY: window.scrollY,
    control,
    chatWasOpen: chatOpen,
    profileWasOpen: profileOpen,
  };

  // The chat is a right-edge overlay. Leaving it open would cover the map the
  // passenger just asked to see, so it closes here and reopens on return.
  if (chatOpen) closeChat(false);

  ensureMapReturnBar();
  switchView('map');

  // The floor must match the place, not whatever was on screen before. The
  // directory filter is the one the passenger can see, so it is what gets set.
  if (place.floor) {
    mapState.floorFilter = place.floor;
    mapState.query = '';
    const search = el('map-fallback-search');
    if (search) search.value = '';
    mapState.shown = PLACES_PER_PAGE;
    syncFloorButtons();
  }

  selectPlace(placeId);

  if (typeof mapModule?.selectPlace === 'function') {
    try {
      mapModule.selectPlace(placeId);
    } catch {
      live.textContent = 'The map view is unavailable. The place details and the official map link still work.';
    }
  }

  const heading = el('map-detail');
  if (heading && !mapState.moduleUp) {
    heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: false });
    heading.addEventListener('blur', () => heading.removeAttribute('tabindex'), { once: true });
  }

  live.textContent = `${place.name}. ${whereLine(place)}. No pin is shown in this release; the official map link opens the airport's own map.`;
  return true;
}

/** Put the passenger back where they were, answer included. */
function returnFromMap() {
  const remembered = mapState.returnTo;
  mapState.returnTo = null;
  const bar = el('map-return');
  if (bar) bar.remove();
  clearMapUrl();

  const view = remembered?.view && TAB_IDS.includes(remembered.view) ? remembered.view : 'departures';

  // Coming from a saved answer means the passenger was inside Profile, which is
  // not a tab. Reopening the same saved guidance is the only way Back returns
  // them to what they were reading rather than to a tab they never chose.
  if (remembered?.profileWasOpen && remembered.cardId) {
    openProfileView();
    if (typeof profileModule?.reopenSaved === 'function') profileModule.reopenSaved(remembered.cardId);
    if (remembered.scrollY != null) window.scrollTo({ top: remembered.scrollY, behavior: 'auto' });
    return;
  }

  switchView(view);

  if (remembered?.scrollY != null) window.scrollTo({ top: remembered.scrollY, behavior: 'auto' });

  // A chat question came from the chat panel, so the panel has to come back with
  // the answer still in it; otherwise Back lands on a page with no answer on it.
  if (remembered?.chatWasOpen && !chatOpen) openChat();

  const target = remembered?.control;
  if (target && target.isConnected) target.focus();
  else if (remembered?.chatWasOpen) el('chat-input')?.focus();
  else el(`tab-${view}`)?.focus();
}

/** The bar that says which answer the map was opened from, and offers Back. */
function ensureMapReturnBar() {
  const existing = el('map-return');
  if (existing) existing.remove();

  const remembered = mapState.returnTo;
  if (!remembered?.question) return;

  const bar = h('div', { id: 'map-return', class: 'map-return' },
    h('p', { class: 'map-return-question', text: `From: ${remembered.question}` }),
    h('button', { type: 'button', class: 'back-button', text: 'Back to the answer' }));

  bar.querySelector('button').addEventListener('click', returnFromMap);

  const view = el('view-map');
  const inner = view?.querySelector('.view-inner');
  if (inner) inner.prepend(bar);
}

/** The Level filter chips above the list. */
const MAP_FLOORS = [
  ['all', 'All floors'],
  ['Level 1', 'Level 1'],
  ['Level 2', 'Level 2'],
];

function syncFloorButtons() {
  const nav = el('map-floors');
  if (!nav) return;
  for (const button of nav.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.floor === mapState.floorFilter));
  }
}

function initMapView() {
  const nav = el('map-floors');
  if (nav) {
    for (const [value, label] of MAP_FLOORS) {
      const button = h('button', { type: 'button', class: 'chip', 'aria-pressed': String(value === mapState.floorFilter), dataset: { floor: value }, text: label });
      button.addEventListener('click', () => {
        mapState.floorFilter = value;
        mapState.shown = PLACES_PER_PAGE;
        syncFloorButtons();
        renderDirectory();
      });
      nav.append(button);
    }
  }

  el('map-fallback-search')?.addEventListener('input', (event) => {
    mapState.query = event.target.value;
    mapState.shown = PLACES_PER_PAGE;
    renderDirectory();
  });

  el('map-more')?.addEventListener('click', () => {
    mapState.shown += PLACES_PER_PAGE;
    renderDirectory();
  });

  const status = el('map-status');
  const fallback = el('map-fallback');

  // Agent 2's canvas is the map. The directory below it is the fallback the
  // shell still owns: it is the only thing a passenger can use if the module
  // fails to load, so it stays hidden whenever the module started.
  let moduleUp = false;
  if (typeof mapModule?.initMap === 'function' && !mapState.failed) {
    try {
      moduleUp = Boolean(mapModule.initMap({
        mount: el('map-mount'),
        places: mapState.all,
        planes: mapState.planes,
        onSelect: (placeId) => selectPlace(placeId),
      }));
    } catch {
      const mount = el('map-mount');
      if (mount) mount.replaceChildren();
      moduleUp = false;
    }
  }

  if (fallback) fallback.hidden = moduleUp;
  mapState.moduleUp = moduleUp;

  // The module states its own scale and no-pin caveat beside the canvas, so
  // repeating the same sentence under it would be noise. The shell only speaks
  // when the module is absent, and then it has to say what replaced it.
  if (status) {
    if (mapState.failed) {
      status.dataset.tone = 'warn';
      status.textContent = 'The place directory could not be loaded, so search and place details are unavailable. Departures, Help, Profile and chat still work. The official airport map is linked below.';
    } else if (moduleUp) {
      status.textContent = '';
      status.hidden = true;
    } else {
      status.hidden = false;
      status.dataset.tone = 'warn';
      status.textContent = mapState.notice
        ? `${mapState.notice} The searchable place list below replaces it.`
        : 'The interactive map is not available in this build, so this release shows the searchable place list. Each place opens on the official airport map.';
    }
  }

  renderDirectory();
  renderDetail();
}

/**
 * Leave the Map view without leaving `#map?floor=2&place=…` in the address bar.
 * A stale hash would put the next reload straight back on a place the passenger
 * has already left, and would overwrite the announcement that follows.
 */
function clearMapUrl() {
  if (/#map(\?|$)/.test(location.hash || '')) {
    history.replaceState(history.state, '', `${location.pathname}${location.search}`);
  }
}

/**
 * A copied link carries the floor and place in the hash. Agent 2's module reads
 * and writes that hash itself, but only the shell can decide which tab is on
 * screen, so without this a shared link restored the place into a hidden Map
 * tab and the passenger saw the Departures board instead.
 */
function viewFromUrl() {
  const params = /#map\?(.*)$/.exec(location.hash || '');
  if (!params) return;
  const wanted = new URLSearchParams(params[1]);
  const floor = wanted.get('floor');
  if (floor === '1' || floor === '2') mapState.floorFilter = `Level ${floor}`;
  const placeId = wanted.get('place');
  if (placeId && mapState.places.has(placeId)) {
    mapState.selectedId = placeId;
  }
  syncFloorButtons();
  renderDirectory();
  renderDetail();
  switchView('map');
}

/* ---------- views (tabs) ---------- */

const TAB_IDS = ['departures', 'services', 'help', 'map'];
const tabs = TAB_IDS.map((id) => el(`tab-${id}`));

let activeView = 'departures';
let previousView = 'departures';

function switchView(id, focusTab = false) {
  if (!TAB_IDS.includes(id)) return;
  // Only the Map view owns the hash, so leaving it drops the deep link.
  if (id !== 'map') clearMapUrl();
  activeView = id;
  for (const tabId of TAB_IDS) {
    const tab = el(`tab-${tabId}`);
    const panel = el(`view-${tabId}`);
    const selected = tabId === id;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    panel.hidden = !selected;
    if (selected) panel.dataset.enter = 'true';
  }
  if (focusTab) el(`tab-${id}`).focus();
}

tabs.forEach((tab) => {
  tab.addEventListener('click', () => switchView(tab.dataset.view));
});

el('tablist').addEventListener('keydown', (event) => {
  const keys = { ArrowLeft: -1, ArrowRight: 1, Home: 0, End: 2 };
  if (!(event.key in keys)) return;
  event.preventDefault();
  let index = TAB_IDS.indexOf(activeView);
  if (event.key === 'Home') index = 0;
  else if (event.key === 'End') index = TAB_IDS.length - 1;
  else index = (index + keys[event.key] + TAB_IDS.length) % TAB_IDS.length;
  switchView(TAB_IDS[index], true);
});

/* ---------- per-view question handling ---------- */

const VIEWS = {
  departures: {
    result: el('result'),
    input: el('question-input'),
    topics: null,
    form: el('ask-form'),
  },
  services: {
    result: el('services-result'),
    input: el('services-question-input'),
    topics: el('services-topics'),
    form: el('services-form'),
  },
  help: {
    result: el('help-result'),
    input: el('help-question-input'),
    topics: el('help-topics'),
    form: el('help-form'),
  },
};

async function ask(question, ctx = VIEWS.departures) {
  const match = matchQuestion(question, state.intents);
  live.textContent = '';

  const pickExample = (text) => {
    ctx.input.value = text;
    ask(text, ctx);
  };

  if (match.kind === 'answer') {
    const card = state.cards.get(match.answerId);
    if (!card) {
      renderDecline(ctx, DECLINE_TEXT.missingCard);
      return;
    }
    ctx.result.replaceChildren(renderAnswer(card));
    mapState.selectedQuestion = card.question;
    mapState.selectedCardId = card.id;
    live.textContent = `${card.question} - status: ${STATUS_LABEL[card.informationStatus]}.`;
    if (card.intent === 'flight-status') {
      await showFlightPanel();
    }
    if (card.intent === 'cancellation') {
      ctx.result.append(h('p', { class: 'handoff-note', text: CANCELLATION_HANDOFF }));
    }
    focusResult(ctx.result);
    return;
  }

  if (match.kind === 'ambiguous') {
    renderDecline(ctx, {
      title: DECLINE_TEXT.ambiguous.title,
      body: DECLINE_TEXT.ambiguousBody(match.candidates.map((c) => `"${c.label}"`).join(' and ')),
      extra: h('div', { class: 'chips' }, candidateButtons(pickExample)(match)),
    });
    live.textContent = 'The question is ambiguous. Please choose one of the options.';
    return;
  }

  if (match.kind === 'out-of-scope') {
    renderDecline(ctx, {
      title: DECLINE_TEXT.outOfScopeTitle(match.label),
      body: match.reason,
    });
    live.textContent = `This topic is out of scope: ${match.label}.`;
    return;
  }

  renderDecline(ctx, DECLINE_TEXT.noMatch);
  live.textContent = 'No verified answer for that question.';
}

function renderDecline(ctx, payload) {
  ctx.result.replaceChildren(buildDecline(payload));
  focusResult(ctx.result);
}

/**
 * The board could not get data. Say so in the board, keep the official link,
 * and never fill the gap with invented rows.
 */
function reportBoardUnavailable(reason) {
  el('sim-warning').textContent = 'Simulated demo data withheld because the flight source failed.';
  el('sim-warning').hidden = false;
  el('fixture-picker').hidden = true;
  el('board-count').textContent = 'No departures to show: the sample board could not be loaded.';
  el('board-more').hidden = true;
  el('flight-detail').replaceChildren(h('p', {
    class: 'flight-problems',
    text: `Flight data source failed: ${reason}. No fallback data is invented - use the official board above.`,
  }));
  live.textContent = 'The departure board could not load. The official Frankfurt board link still works.';
}

function showDecline(payload) {
  renderDecline(VIEWS.departures, payload);
}

/* ---------- departure board ---------- */

function flightField(label, value, note) {
  return h('div', { class: 'flight-field' },
    h('span', { class: 'flight-label', text: label }),
    h('span', { class: value ? 'flight-value' : 'flight-value is-missing', text: value ?? 'Not available' }),
    note ? h('span', { class: 'flight-note', text: note }) : null);
}

function renderFlight(flight, meta) {
  const box = el('flight-detail');
  const age = flight.ageMinutes;
  const ageText = age === null
    ? 'Update time unknown'
    : age < 0
      ? `Update timestamp is in the future (${Math.abs(age)} min) - treat as unreliable`
      : `Updated ${age} min before this page loaded (simulated)`;

  const problems = [];
  if (flight.gateStatus === 'not yet assigned') {
    problems.push('The gate has not been assigned yet. That is normal; it does not mean the flight is cancelled. Check the official board closer to departure.');
  }
  if (flight.conflict) {
    problems.push(`Sources disagree: ${flight.conflict.explanation} (${flight.conflict.values.join(' vs ')}). The prototype will not choose between them.`);
  }
  if (flight.stale) {
    problems.push(`This record is ${age === null ? 'of unknown age' : `${age} minutes old`}, which is older than the ${meta.staleAfterMinutes}-minute freshness limit. Treat the status as possibly outdated.`);
  }

  const gateValue = flight.conflict
    ? flight.conflict.values.join('  /  ')
    : flight.gate;

  // Completeness is read from the record itself. A cancellation legitimately has
  // no gate and no boarding time, so the panel must not claim every field is
  // present merely because no problem was raised.
  const missing = [];
  if (!flight.gate && !flight.conflict) missing.push('gate');
  if (!flight.boarding) missing.push('boarding');
  if (age === null) missing.push('status update time');

  box.replaceChildren(...[
    h('p', { class: 'flight-headline' },
      h('strong', { text: flight.flightNumber }),
      ` ${flight.airline} \u00b7 ${flight.route} \u00b7 scheduled ${new Date(flight.scheduledDeparture).toLocaleString('en-GB', { timeZone: 'Europe/Berlin', dateStyle: 'medium', timeStyle: 'short' })} (Berlin time)`),
    h('div', { class: 'flight-grid' },
      flightField('Status', capitalize(flight.status), ageText),
      flightField('Terminal', flight.terminal ? `Terminal ${flight.terminal}` : null, flight.checkInArea),
      flightField('Gate', gateValue, flight.gateStatus),
      flightField('Boarding', flight.boarding, flight.boarding
        ? null
        : flight.status === 'cancelled' ? 'not applicable' : 'Not published yet'),
    ),
    problems.length
      ? h('ul', { class: 'flight-problems' }, problems.map((p) => h('li', { text: p })))
      : null,
    missing.length
      ? h('p', { class: 'flight-note', text: `Not in this simulated record: ${missing.join(', ')}. Missing fields are left blank rather than filled in.` })
      : h('p', { class: 'flight-ok', text: 'All fields present in this simulated record. A complete record is the exception, not the norm.' }),
    flight.status === 'cancelled'
      ? h('p', { class: 'flight-ok' },
        'This simulated cancellation hands over to the real, conditional passenger-rights guidance. ',
        h('button', { type: 'button', class: 'link-button', text: 'Show what EU rules say you can ask for' }))
      : null,
  ].filter(Boolean));

  const handoff = box.querySelector('.link-button');
  if (handoff) {
    handoff.addEventListener('click', async () => {
      el('question-input').value = 'My flight was cancelled, what do I do now?';
      await ask('My flight was cancelled, what do I do now?');
    });
  }
}

function capitalize(text) {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

/* ---------- board display state: default cap, search, show more ---------- */

const BOARD_CAP = 12;

const board = {
  flights: [],
  query: '',
  expanded: false,
};

function boardMatches(f, q) {
  const hay = [f.flightNumber, f.airline, f.destination?.name, f.destination?.iata]
    .filter(Boolean).join(' ').toLowerCase();
  return q.split(/\s+/).filter(Boolean).every((term) => hay.includes(term));
}

function renderBoard() {
  const q = board.query.trim().toLowerCase();
  const matching = q ? board.flights.filter((f) => boardMatches(f, q)) : board.flights;
  const shown = q ? matching : matching.slice(0, board.expanded ? matching.length : BOARD_CAP);
  el('board-rows').replaceChildren(
    ...[el('board-rows').querySelector('.board-header'), ...shown.map(boardRow)],
  );

  const countEl = el('board-count');
  const moreBtn = el('board-more');
  const clearBtn = el('board-search-clear');
  if (q) {
    countEl.textContent = matching.length === 0
      ? `No departures match "${board.query.trim()}". Check the spelling, or use the official board link above.`
      : `Showing ${matching.length} of ${board.flights.length} departures.`;
    moreBtn.hidden = true;
    clearBtn.hidden = false;
  } else {
    countEl.textContent = matching.length > BOARD_CAP
      ? (board.expanded
        ? `Showing all ${matching.length} departures.`
        : `Showing ${BOARD_CAP} of ${matching.length} departures.`)
      : `Showing ${matching.length} of ${matching.length} departures.`;
    moreBtn.hidden = board.expanded || matching.length <= BOARD_CAP;
    clearBtn.hidden = true;
  }
  return matching;
}

function boardRow(flight) {
  const time = new Date(flight.scheduledDeparture).toLocaleTimeString('en-GB', {
    timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit',
  });
  const statusWord = flight.statusLabel ?? capitalize(flight.status);
  const gate = flight.conflict
    ? flight.conflict.values.join(' / ')
    : (flight.gate ?? 'Not assigned');
  const stale = flight.stale ? ' - stale' : '';
  const row = h('div', { class: 'board-row', role: 'row', dataset: { stale: String(Boolean(flight.stale)) } },
    h('span', { class: 'cell-time', role: 'cell', text: time }),
    h('span', { class: 'cell-flight', role: 'cell', text: flight.flightNumber }),
    h('span', { class: 'cell-dest', role: 'cell', text: flight.route }),
    h('span', { class: 'cell-gate', role: 'cell', text: gate }),
    h('span', { class: 'cell-status', role: 'cell', dataset: { status: flight.status }, text: statusWord + stale }),
  );
  row.addEventListener('click', () => {
    state.activeFixture = flight;
    el('fixture-select').value = flight.id;
    renderFlight(flight, state.flights);
    live.textContent = `Simulated record ${flight.id} shown below the board.`;
  });
  return row;
}

function renderBoardRows(flights) {
  board.flights = flights;
  board.query = '';
  board.expanded = false;
  renderBoard();
}

async function showFlightPanel() {
  const panel = el('flight-panel');
  panel.hidden = false;
  // The official board is the only safe route when the feed fails, so it is set
  // before any fetch that might fail.
  el('official-board').href = OFFICIAL_BOARD_URL;
  el('board-source-link').href = OFFICIAL_BOARD_URL;
  if (!state.flights) {
    let response;
    try {
      response = await fetch('/api/flights?mode=simulated');
    } catch (error) {
      // A dead server or a blocked request throws instead of returning a
      // status. That used to escape as an unhandled rejection: the board kept
      // its header with zero rows and no row ever explained why.
      reportBoardUnavailable(`the request could not be made (${error.message})`);
      return;
    }
    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      const reason = String(detail.message ?? `HTTP ${response.status}`).replace(/\.$/, '');
      reportBoardUnavailable(reason);
      return;
    }
    state.flights = await response.json();
    el('fixture-picker').hidden = false;
    el('sim-warning').textContent = state.flights.disclaimer;
    el('sim-warning').hidden = false;
    el('official-board').href = state.flights.officialBoardUrl;
    el('board-source-link').href = state.flights.officialBoardUrl;
    // One honest source line above the rows: what this board is, where real
    // data lives. The demo clock is internal - never shown as an update time.
    const mode = state.flights.sourceMode;
    const sourceText = mode === 'live'
      ? `Live board - updated ${state.flights.fetchedAt}`
      : mode === 'schedule'
        ? `Schedule for ${state.flights.scheduleDate}`
        : 'Sample flights';
    el('board-source-line').firstChild.textContent = `${sourceText} \u00B7 `;
    const select = el('fixture-select');
    // The picker offers the controlled example rows, not the whole board: the
    // board is now ~40 departures, and listing all of them in a select makes the
    // special cases impossible to find.
    const examples = state.flights.fixtures ?? state.flights.flights;
    select.replaceChildren(...examples.map((flight) => h('option', {
      value: flight.id,
      text: `${flight.id.replace('FX-', '')} - ${flight.status}${flight.gateStatus === 'conflicting' ? ', conflicting gate' : ''}`,
    })));
    select.addEventListener('change', () => {
      const chosen = state.flights.flights.find((f) => f.id === select.value);
      state.activeFixture = chosen;
      renderFlight(chosen, state.flights);
      live.textContent = `Simulated fixture ${chosen.id} shown.`;
    });
    state.activeFixture = state.flights.flights[0];
    renderBoardRows(state.flights.flights);
  }
  el('fixture-select').value = state.activeFixture.id;
  renderFlight(state.activeFixture, state.flights);
}

/* ---------- board search + show more wiring ---------- */

el('board-search-input').addEventListener('input', () => {
  board.query = el('board-search-input').value;
  board.expanded = false;
  renderBoard();
  const q = board.query.trim().toLowerCase();
  if (q) {
    const n = board.flights.filter((f) => boardMatches(f, q)).length;
    live.textContent = n === 0
      ? `No departures match. ${board.flights.length} departures are still on the board.`
      : `${n} of ${board.flights.length} departures match the search.`;
  } else {
    live.textContent = `Search cleared. Showing ${Math.min(BOARD_CAP, board.flights.length)} of ${board.flights.length} departures.`;
  }
});

el('board-search-clear').addEventListener('click', () => {
  el('board-search-input').value = '';
  board.query = '';
  board.expanded = false;
  renderBoard();
  el('board-search-input').focus();
  live.textContent = `Search cleared. Showing ${Math.min(BOARD_CAP, board.flights.length)} of ${board.flights.length} departures.`;
});

el('board-more').addEventListener('click', () => {
  board.expanded = true;
  renderBoard();
  live.textContent = `Showing all ${board.flights.length} departures.`;
});

/* ---------- topic count, view topic chips ---------- */

function renderTopicCount(cards) {
  const counts = { verified: 0, uncertain: 0, outdated: 0, unavailable: 0, simulated: 0 };
  for (const card of cards) counts[card.informationStatus] = (counts[card.informationStatus] || 0) + 1;
  const parts = [`${counts.verified} confirmed against current official pages`];
  const flagged = counts.uncertain + counts.outdated;
  if (flagged) {
    parts.push(`${flagged} flagged as possibly outdated or uncertain`);
  }
  if (counts.unavailable) {
    parts.push(`${counts.unavailable} that only routes you to the official flight board`);
  }
  el('topic-count').textContent =
    `This demo covers ${cards.length} sourced topics for Frankfurt Airport: ${parts.join(', ')}.`;
}

const VIEW_TOPICS = {
  services: ['pharmacy', 'accessibility-assistance', 'hidden-disability', 'first-aid', 'wifi', 'train-alternative', 'terminal-change'],
  help: ['flight-status', 'cancellation', 'delay-rights'],
};

function renderViewTopics() {
  for (const [viewName, ids] of Object.entries(VIEW_TOPICS)) {
    const host = VIEWS[viewName].topics;
    if (!host) continue;
    for (const id of ids) {
      const intent = state.intents.intents.find((i) => i.id === id);
      if (!intent?.supported) continue;
      const question = intent.exampleQuestions?.[0] ?? intent.label;
      const button = h('button', { type: 'button', class: 'chip', text: question });
      button.addEventListener('click', () => {
        VIEWS[viewName].input.value = question;
        ask(question, VIEWS[viewName]);
      });
      host.append(button);
    }
  }
}

/* ---------- per-view search filters (chips + labels only, wording intact) ---------- */

const VIEW_SEARCH = {
  services: { input: () => el('services-search-input'), host: () => el('services-topics'), label: 'service questions' },
  help: { input: () => el('help-search-input'), host: () => el('help-topics'), label: 'help questions' },
};

function wireViewSearch(viewName) {
  const cfg = VIEW_SEARCH[viewName];
  if (!cfg) return;
  const input = cfg.input();
  if (!input) return;
  input.addEventListener('input', () => {
    const q = input.value.trim().toLowerCase();
    const host = cfg.host();
    let visible = 0;
    for (const chip of host.querySelectorAll('.chip')) {
      const show = !q || chip.textContent.toLowerCase().includes(q);
      chip.hidden = !show;
      if (show) visible += 1;
    }
    let note = host.parentElement.querySelector('.search-match-note');
    if (!note) {
      note = document.createElement('p');
      note.className = 'search-match-note';
      note.setAttribute('role', 'status');
      host.parentElement.insertBefore(note, host.nextSibling);
    }
    note.textContent = q
      ? (visible === 0
        ? `No ${cfg.label} match this search. The question box above still answers anything in scope.`
        : `${visible} of ${host.querySelectorAll('.chip').length} ${cfg.label} match.`)
      : '';
  });
}

wireViewSearch('services');
wireViewSearch('help');

/* ---------- chat panel (same matcher, same cards, same wording) ---------- */

const chatPanel = el('chat-panel');
const chatLauncher = el('chat-launcher');
const chatTranscript = el('chat-transcript');
let chatOpen = false;
let chatCloseTimer = null;

function renderChatEmpty() {
  const wrap = h('div', { class: 'chat-empty' },
    h('p', { text: 'This chat answers from the same sourced topics as the page: airport services, flight status, cancellations, accessibility. It declines rather than guesses.' }),
    h('p', { class: 'chat-empty-label', text: 'Try one:' }));
  const chips = h('div', { class: 'chips' });
  for (const suggestion of suggestions(state.intents, 3)) {
    const button = h('button', { type: 'button', class: 'chip', text: suggestion.text });
    button.addEventListener('click', () => chatAsk(suggestion.text));
    chips.append(button);
  }
  wrap.append(chips);
  return wrap;
}

async function chatAsk(question) {
  const empty = chatTranscript.querySelector('.chat-empty');
  if (empty) empty.remove();

  const entry = h('div', { class: 'chat-entry' },
    h('p', { class: 'chat-q', text: `You asked: ${question}` }));
  chatTranscript.append(entry);

  const pickExample = (text) => {
    el('chat-input').value = text;
    chatAsk(text);
  };

  try {
    const match = matchQuestion(question, state.intents);

    if (match.kind === 'answer') {
      const card = state.cards.get(match.answerId);
      if (!card) {
        entry.append(buildDecline(DECLINE_TEXT.missingCard));
      } else {
        entry.append(renderAnswer(card, { collapseSources: true, from: 'chat' }));
        mapState.selectedQuestion = question;
        mapState.selectedCardId = card.id;
        if (card.intent === 'cancellation') {
          entry.append(h('p', { class: 'handoff-note', text: CANCELLATION_HANDOFF }));
        }
        if (card.intent === 'flight-status') {
          const boardButton = h('button', { type: 'button', class: 'link-button', text: 'Show the simulated flight board on the main page' });
          boardButton.addEventListener('click', async () => {
            closeChat(false);
            switchView('departures');
            await showFlightPanel();
            const heading = el('flight-heading');
            heading.setAttribute('tabindex', '-1');
            heading.focus();
          });
          entry.append(boardButton);
        }
      }
    } else if (match.kind === 'ambiguous') {
      const links = candidateButtons(pickExample)(match);
      entry.append(buildDecline({
        title: DECLINE_TEXT.ambiguous.title,
        body: DECLINE_TEXT.ambiguousBody(match.candidates.map((c) => `"${c.label}"`).join(' and ')),
        extra: h('div', { class: 'chips' }, links),
      }));
    } else if (match.kind === 'out-of-scope') {
      entry.append(buildDecline({
        title: DECLINE_TEXT.outOfScopeTitle(match.label),
        body: match.reason,
      }));
    } else {
      entry.append(buildDecline(DECLINE_TEXT.noMatch));
    }
  } catch (error) {
    entry.append(h('p', { class: 'chat-error', text: `Something went wrong while matching your question (${error.message}). Nothing was invented - try again or use the main page.` }));
  }

  chatTranscript.scrollTop = chatTranscript.scrollHeight;
}

function openChat() {
  if (chatOpen) return;
  clearTimeout(chatCloseTimer);
  chatOpen = true;
  chatPanel.hidden = false;
  chatPanel.dataset.open = 'false';
  // Force a layout so the closed transform is the computed starting point;
  // otherwise the slide-in transition never runs from display:none.
  void chatPanel.offsetWidth;
  chatPanel.dataset.open = 'true';
  chatLauncher.setAttribute('aria-expanded', 'true');
  if (!chatTranscript.children.length) chatTranscript.append(renderChatEmpty());
  el('chat-input').focus();
}

function closeChat(refocus = true) {
  if (!chatOpen) return;
  chatOpen = false;
  chatPanel.dataset.open = 'false';
  chatLauncher.setAttribute('aria-expanded', 'false');
  chatCloseTimer = setTimeout(() => { chatPanel.hidden = true; }, 240);
  if (refocus) chatLauncher.focus();
}

chatLauncher.addEventListener('click', () => {
  if (chatOpen) closeChat();
  else openChat();
});
el('chat-close').addEventListener('click', () => closeChat());
el('chat-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const question = el('chat-input').value;
  if (!question.trim()) return;
  chatAsk(question);
  el('chat-input').value = '';
});

// On phone widths the panel covers the viewport, so focus must not escape it.
chatPanel.addEventListener('keydown', (event) => {
  if (event.key !== 'Tab') return;
  if (!window.matchMedia('(max-width: 34rem)').matches) return;
  const focusables = chatPanel.querySelectorAll('button, input, [tabindex]:not([tabindex="-1"])');
  if (!focusables.length) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

/* ---------- profile view ---------- */
// The Profile behaviour lives in /profile.js. The shell keeps the markup and
// the button wiring, and the module owns deciding what the panel shows.

const profileButton = el('profile-button');
const profilePanel = el('profile-panel');
let profileOpen = false;

/** Put the shell back on the tab the person came from. */
function restoreShellView(viewId) {
  const target = TAB_IDS.includes(viewId) ? viewId : 'departures';
  for (const tabId of TAB_IDS) {
    el(`view-${tabId}`).hidden = tabId !== target;
    const tab = el(`tab-${tabId}`);
    if (!tab) continue;
    const selected = tabId === target;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
  }
  activeView = target;
  previousView = target;
}

initProfile?.({
  button: profileButton,
  panel: profilePanel,
  // Saving is a Profile feature but the guidance and the renderer belong to the
  // shell, so both are injected rather than reached for. The lookup resolves an
  // id at open time, which is what makes an edited answer show its new wording.
  getCard: (id) => state.cards.get(id),
  renderAnswer: (card) => renderAnswer(card, { from: 'saved' }),
  onClose: (viewId) => {
    profileOpen = false;
    restoreShellView(viewId);
  },
});

function openProfileView() {
  const view = TAB_IDS.includes(activeView) ? activeView : previousView;
  profileOpen = true;
  for (const tabId of TAB_IDS) el(`view-${tabId}`).hidden = true;
  openProfile?.(view);
}

function closeProfileView({ restoreFocus = true } = {}) {
  if (!profileOpen) return;
  // closeProfile() restores the tab through onClose, then focuses the button.
  closeProfile?.({ restoreFocus });
}

profileButton.addEventListener('click', () => {
  // If the Profile module is missing the button is inert, so it says why
  // instead of looking broken.
  if (!profileModule) {
    live.textContent = 'Profile is unavailable because /profile.js did not load. The rest of the app still works.';
    return;
  }
  if (profileOpen) closeProfileView({ restoreFocus: true });
  else openProfileView();
});

// Capture phase on purpose: a click inside the panel can re-render it, which
// detaches the node that was clicked. By the time a bubble-phase handler runs,
// profilePanel.contains(event.target) is false and Profile would close on its
// own buttons. Testing containment before the inner handlers run keeps the
// decision honest.
document.addEventListener('click', (event) => {
  if (!profileOpen) return;
  if (profilePanel.contains(event.target) || profileButton.contains(event.target)) return;
  closeProfileView({ restoreFocus: false });
}, true);

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (profileOpen) {
    closeProfileView({ restoreFocus: true });
    return;
  }
  if (chatOpen) closeChat(true);
});

/* ---------- boot ---------- */

async function boot() {
  const [cardsResponse, intentsResponse] = await Promise.all([
    fetch('/api/answers'),
    fetch('/api/intents'),
  ]);
  if (!cardsResponse.ok || !intentsResponse.ok) {
    throw new Error(`content request failed (${cardsResponse.status} / ${intentsResponse.status})`);
  }
  const cards = await cardsResponse.json();
  state.intents = await intentsResponse.json();
  for (const card of cards.cards) state.cards.set(card.id, card);
  renderTopicCount(cards.cards);

  renderViewTopics();

  const chips = el('chips');
  const datalist = el('suggestions');
  for (const suggestion of suggestions(state.intents, 6)) {
    const button = h('button', { type: 'button', class: 'chip', text: suggestion.text });
    button.addEventListener('click', () => {
      el('question-input').value = suggestion.text;
      ask(suggestion.text);
    });
    chips.append(button);
    datalist.append(h('option', { value: suggestion.text }));
  }

  for (const ctx of Object.values(VIEWS)) {
    ctx.form.addEventListener('submit', (event) => {
      event.preventDefault();
      const question = ctx.input.value;
      if (!question.trim()) return;
      ask(question, ctx);
    });
  }

  await showFlightPanel();

  // The place directory is loaded after the board, so a slow or failing map
  // backend cannot delay the departures a passenger opens the app for. Failure
  // is recorded in mapState.failed and reported in the Map view only.
  await loadPlaceDirectory();
  initMapView();
  viewFromUrl();

  live.textContent = 'Ready. Ask a question or choose an example.';
}

boot().catch((error) => {
  // The answer region and the topic line are the two places that otherwise
  // sit on a placeholder forever. Replace both with the reason.
  const topics = el('topic-count');
  if (topics) topics.textContent = 'Sourced topics could not be loaded from the server.';
  showDecline({
    title: 'The prototype could not load its verified content',
    body: `Loading failed: ${error.message}. No answer is invented when content is missing.`,
  });
  live.textContent = 'The prototype could not load its verified content.';
});
