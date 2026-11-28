// Show airport staff - src/staff.js
//
// Passenger situation: someone at Frankfurt Airport knows what they need but
// cannot explain it in German. They pick a request, get one large readable
// German phrase, and turn the phone toward a staff member.
//
// Ownership: a dedicated module with a small Help integration point. The
// departure board and Profile belong to other owners. Bundled phrases mean
// opening a card needs no translation service and no network call.
//
// Structure: two states, managed by showPicker()/showPhrase().
//   picker - the labelled entry point plus the four request choices.
//   phrase - one card: German first, English meaning underneath, Back on top.
// Back restores focus to the phrase button that was pressed. Escape returns
// from a phrase to the picker. No transcript, no personal information.

const live = () => document.getElementById('live-region');

/** Bundled phrases. German text is shown as written; English is the meaning. */
const PHRASES = [
  {
    id: 'pharmacy',
    english: 'Find a pharmacy',
    german: 'Wo finde ich die nächste Apotheke?',
    englishMeaning: 'Where can I find the nearest pharmacy?',
  },
  {
    id: 'wheelchair',
    english: 'Request wheelchair assistance',
    german: 'Ich benötige eine Rollstuhlhilfe, bitte.',
    englishMeaning: 'I need wheelchair assistance, please.',
  },
  {
    id: 'cancelled',
    english: 'My flight was cancelled',
    german: 'Mein Flug wurde annulliert.',
    englishMeaning: 'My flight was cancelled.',
  },
  {
    id: 'gate',
    english: 'Find my gate',
    german: 'Wo ist mein Gate?',
    englishMeaning: 'Where is my gate?',
  },
];

/* ------------------------------------------------------------------ state */

const state = {
  root: null,
  wired: false,
  lastPhraseId: null,
  // The shell ships the section heading inside the mount point. It is kept in
  // this array while the picker or a phrase card occupies the root, so the
  // section never loses the title it is labelled by.
  heading: [],
};

/**
 * Replace the root's content, keeping the shell's heading.
 *
 * A plain replaceChildren() here removed the very <h3> the section names itself
 * with, so "Show airport staff" vanished the moment the module booted and the
 * region became an unnamed landmark. The heading is the shell's, not ours, so it
 * is set aside and re-attached ahead of whatever we render.
 */
function swapContent(...nodes) {
  state.root.replaceChildren(...state.heading, ...nodes);
}

/* ----------------------------------------------------------------- render */

/** The one element builder. All phrase text goes in as text nodes, never as
 *  parsed markup - the same safety property the shell's h() builder pins. */
function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function buildPicker() {
  const head = make('div', 'staff-head');
  head.append(
    make('p', 'staff-lede', 'Pick what you need. A short German phrase appears, ready to show to a staff member.'),
    make('p', 'staff-privacy', 'No translation service, no stored data - the phrases are built into this page.'),
  );

  const choices = make('div', 'staff-choices');
  for (const phrase of PHRASES) {
    const button = make('button', 'staff-choice', phrase.english);
    button.type = 'button';
    button.dataset.staffPhrase = phrase.id;
    choices.append(button);
  }
  return [head, choices];
}

/**
 * The visible title. Only used when the mount point has no heading of its own,
 * so a shell that already labels the section never gets a duplicate title.
 */
function buildTitle() {
  const title = make('h3', 'staff-title', 'Show airport staff');
  title.id = 'staff-heading';
  return title;
}

function buildPhrase(phrase) {
  const backRow = make('p', 'staff-back-row');
  const back = make('button', 'staff-back', 'Back');
  back.type = 'button';
  back.dataset.staffBack = '';
  backRow.append(back);

  const german = make('p', 'staff-phrase-german', phrase.german);
  german.lang = 'de';

  const card = make('div', 'staff-phrase-card');
  card.tabIndex = -1;
  card.dataset.staffCard = '';
  card.append(
    make('p', 'staff-phrase-label', 'Show this to a staff member'),
    german,
    make('p', 'staff-phrase-english', phrase.englishMeaning),
    make('p', 'staff-privacy', 'Showing one request to one staff member. No transcript, nothing stored or sent.'),
  );
  return [backRow, card];
}

/* ------------------------------------------------------------------ views */

function showPicker({ focusFirst = true } = {}) {
  swapContent(...buildPicker());
  if (focusFirst) {
    const first = state.root.querySelector('.staff-choice');
    if (first) first.focus();
  }
}

/**
 * Return to the picker with focus on the phrase that was just open.
 *
 * Restoring by id, not by node: buildPicker() recreates every button, so a
 * remembered element is always detached by the time we try to focus it. The
 * fallback is the first choice, which is at least in the picker.
 */
function backToPicker(announceText) {
  const id = state.lastPhraseId;
  swapContent(...buildPicker());
  const target = id ? state.root.querySelector(`[data-staff-phrase="${id}"]`) : null;
  (target ?? state.root.querySelector('.staff-choice'))?.focus();
  const announce = live();
  if (announce && announceText) announce.textContent = announceText;
}

function showPhrase(phrase) {
  swapContent(...buildPhrase(phrase));
  const card = state.root.querySelector('[data-staff-card]');
  if (card) card.focus();
  const announce = live();
  if (announce) announce.textContent = `German phrase ready: ${phrase.german}`;
}

/* ------------------------------------------------------------------ wiring */

function wireOnce() {
  if (state.wired) return;
  state.wired = true;

  injectStyles();

  // Event delegation: the picker and phrase states replace their content, so
  // the click handler must live on the stable root, not on the swapped children.
  state.root.addEventListener('click', (event) => {
    const choice = event.target.closest('[data-staff-phrase]');
    if (choice) {
      const phrase = PHRASES.find((p) => p.id === choice.dataset.staffPhrase);
      if (phrase) {
        state.lastPhraseId = phrase.id;
        showPhrase(phrase);
      }
      return;
    }
    if (event.target.closest('[data-staff-back]')) {
      backToPicker('Back to the phrase choices.');
    }
  });

  state.root.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (!state.root.querySelector('[data-staff-card]')) return;
    event.stopPropagation();
    backToPicker();
  });
}

/* ------------------------------------------------------------------ styles */

/** Scoped styles live here because src/styles.css belongs to the UI owner this
 *  round. Everything is prefixed .staff- so it cannot collide with the shell. */
function injectStyles() {
  if (document.getElementById('staff-module-styles')) return;
  const style = document.createElement('style');
  style.id = 'staff-module-styles';
  style.textContent = `
.staff-head { margin: 0 0 12px; }
.staff-lede { margin: 0 0 6px; color: var(--ink-soft, #445263); }
.staff-privacy {
  margin: 0;
  font-size: 15px;
  color: var(--ink-soft, #445263);
}
.staff-choices {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin: 0 0 14px;
}
.staff-choice {
  font: inherit;
  font-weight: 600;
  color: var(--ink, #15283B);
  background: var(--surface, #FFFFFF);
  border: 2px solid var(--rule, #D3DCE5);
  border-radius: var(--radius, 8px);
  min-height: 44px;
  padding: 10px 16px;
  cursor: pointer;
}
.staff-choice:hover { border-color: var(--navy, #10243A); }
.staff-choice:focus-visible {
  outline: var(--focus-ring, 3px solid #1B6FD8);
  outline-offset: 2px;
}
.staff-back-row { margin: 0 0 10px; }
.staff-back {
  font: inherit;
  font-weight: 600;
  color: var(--navy, #10243A);
  background: var(--surface, #FFFFFF);
  border: 2px solid var(--rule, #D3DCE5);
  border-radius: 999px;
  padding: 8px 18px;
  min-height: 44px;
  cursor: pointer;
}
.staff-back:hover { border-color: var(--navy, #10243A); }
.staff-back:focus-visible {
  outline: var(--focus-ring, 3px solid #1B6FD8);
  outline-offset: 2px;
}
.staff-phrase-card {
  border: 2px solid var(--rule, #D3DCE5);
  border-radius: var(--radius, 8px);
  background: var(--surface, #FFFFFF);
  padding: 22px;
}
.staff-phrase-card:focus { outline: none; }
.staff-phrase-card:focus-visible {
  outline: var(--focus-ring, 3px solid #1B6FD8);
  outline-offset: 2px;
}
.staff-phrase-label {
  margin: 0 0 10px;
  font-size: 15px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--ink-soft, #445263);
}
.staff-phrase-german {
  margin: 0 0 8px;
  font-size: clamp(26px, 6vw, 34px);
  line-height: 1.25;
  font-weight: 600;
  color: var(--ink, #15283B);
  overflow-wrap: anywhere;
}
.staff-phrase-english {
  margin: 0;
  font-size: 19px;
  color: var(--ink-soft, #445263);
  overflow-wrap: anywhere;
}
.staff-privacy { margin: 14px 0 0; }
@media (prefers-reduced-motion: reduce) {
  .staff-root * { transition: none; }
}
`;
  document.head.appendChild(style);
}

/* ------------------------------------------------------------------ exports */

/** Small Help integration point: mount into a container inside #view-help. */
export function initStaffPhrases({ mount } = {}) {
  const root = mount || document.getElementById('staff-phrases');
  if (!root) return null;
  state.root = root;
  root.classList.add('staff-root');

  // Adopt the shell's heading rather than deleting it. If the mount point has
  // none, supply one so the section is never unlabelled and its aria-labelledby
  // always resolves to a real element.
  state.heading = [...root.children].filter((node) => node.tagName === 'H3');
  if (!state.heading.length) {
    // Only reuse the id when nothing else in the document already claims it.
    const title = buildTitle();
    if (document.getElementById(title.id)) title.id = 'staff-heading-fallback';
    state.heading = [title];
    if (!root.getAttribute('aria-labelledby')) root.setAttribute('aria-labelledby', title.id);
    else if (!document.getElementById(root.getAttribute('aria-labelledby'))) {
      root.setAttribute('aria-labelledby', title.id);
    }
  }

  wireOnce();
  showPicker({ focusFirst: false });
  return { showPicker, showPhrase, phrases: PHRASES };
}

export const __internals = { PHRASES, buildPicker, buildPhrase, showPicker, showPhrase };

// Self-mounting: the labelled container in Help is the integration point, so
// the module works whether or not app.js ever learns about it.
function boot() {
  initStaffPhrases({});
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}