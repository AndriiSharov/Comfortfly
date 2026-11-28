/**
 * Saved answers - the storage half of the Profile's "Saved answers" section.
 *
 * Deliberately DOM-free and network-free so `node --test` can exercise the
 * rules directly. The rendering lives in profile.js and the save control lives
 * in app.js's shared answer renderer; both call into here.
 *
 * The point of the feature: a passenger reads the wheelchair-assistance
 * guidance at home and wants it back in one tap at the airport. So the thing
 * stored is a *stable id*, never a copy of the answer. Every reopen resolves
 * the id against the guidance currently loaded, which means an edited answer
 * shows its latest wording instead of a stale snapshot.
 *
 * Only ids are kept. No free text, no names, no timestamps that would leak
 * anything about the person, and nothing is ever sent anywhere.
 */

/** Browser-storage key. Versioned so a future shape change can migrate. */
export const SAVED_KEY = 'comfortfly.saved-answers.v1';

/**
 * Short titles, keyed by the answer's `intent` id.
 *
 * A saved list needs a label that fits on one line, and the full question is
 * too long for that. These are category names, not invented facts, and
 * `titleFor` falls back to the question itself if a new intent appears before
 * this map is updated - so a missing entry degrades instead of crashing.
 */
const SHORT_TITLES = {
  'accessibility-assistance': 'Wheelchair and assistance',
  'hidden-disability': 'Hidden disability and lanyard',
  pharmacy: 'Pharmacy and medication',
  'first-aid': 'First aid and medical help',
  'lost-boarding-pass': 'Lost boarding pass',
  cancellation: 'Flight cancelled',
  'delay-rights': 'Delay, care and compensation',
  'train-alternative': 'Taking the train instead',
  'terminal-change': 'Which terminal to use',
  wifi: 'Free Wi-Fi',
};

/** The one answer that must never be saved, because it goes stale in minutes. */
const UNSAVEABLE_INTENTS = new Set(['flight-status']);

/**
 * Can this answer be saved?
 *
 * The rule is the data itself: an answer is saveable only when it is written
 * from official static sources (`dataMode === 'static-official'`). That
 * automatically excludes the flight-status answer, whose `dataMode` is `none`
 * because gates and boarding times change too fast to keep. The intent check
 * is a second, explicit guard so the exclusion cannot be lost by accident if
 * the flight card's dataMode is ever changed.
 *
 * @param {{dataMode?: string, intent?: string}} card
 * @returns {boolean}
 */
export function isSaveable(card) {
  if (!card || typeof card !== 'object') return false;
  if (card.dataMode !== 'static-official') return false;
  if (UNSAVEABLE_INTENTS.has(card.intent)) return false;
  return typeof card.id === 'string' && card.id.length > 0;
}

/**
 * Why an answer cannot be saved, in words a passenger can act on. Returns null
 * when the answer is saveable.
 *
 * @param {{dataMode?: string, intent?: string}} card
 * @returns {string|null}
 */
export function unsaveableReason(card) {
  if (!card) return 'That answer is not available to save.';
  if (card.intent === 'flight-status' || card.dataMode === 'none') {
    return 'Flight status, gates and boarding times change too quickly to save. Check the board instead.';
  }
  if (isSaveable(card)) return null;
  return 'That answer cannot be saved.';
}

/**
 * A short, single-line title for the saved list.
 *
 * @param {{intent?: string, question?: string, id?: string}} card
 * @returns {string}
 */
export function titleFor(card) {
  if (!card) return 'Saved answer';
  const mapped = SHORT_TITLES[card.intent];
  if (mapped) return mapped;

  // Fall back to the question, trimmed to its first clause and capped, so an
  // unmapped intent still shows something meaningful rather than an id.
  const question = typeof card.question === 'string' ? card.question.trim() : '';
  if (!question) return 'Saved answer';
  const firstClause = question.split(/[.?!;:]/)[0].trim() || question;
  return firstClause.length > 60 ? `${firstClause.slice(0, 57).trimEnd()}\u2026` : firstClause;
}

/** Storage may be missing, blocked or a stub in tests. Never assume it works. */
function safeGet(storage) {
  try {
    return storage.getItem(SAVED_KEY);
  } catch {
    return null;
  }
}

/**
 * Read the saved ids, defensively.
 *
 * Corrupt or unexpected JSON yields an empty list rather than throwing: a
 * broken saved list must not take the Profile down with it.
 *
 * @param {Storage} storage
 * @returns {string[]} deduplicated ids, in saved order
 */
export function readSaved(storage) {
  const raw = safeGet(storage);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? parsed : parsed?.ids;
    if (!Array.isArray(list)) return [];
    return dedupe(list.filter((id) => typeof id === 'string' && id.length > 0));
  } catch {
    return [];
  }
}

/** Remove duplicates while keeping the first occurrence in order. */
function dedupe(ids) {
  const seen = new Set();
  const out = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

/**
 * Persist the ids.
 *
 * @param {Storage} storage
 * @param {string[]} ids
 * @returns {boolean} false when storage refused, so the caller can say so
 */
export function writeSaved(storage, ids) {
  try {
    storage.setItem(SAVED_KEY, JSON.stringify(dedupe(ids)));
    return true;
  } catch {
    return false;
  }
}

/**
 * Add an id. Saving twice does not create a second entry.
 *
 * @param {string[]} ids current ids
 * @param {string} id id to add
 * @returns {string[]} new list
 */
export function addSaved(ids, id) {
  if (typeof id !== 'string' || !id) return dedupe(ids);
  if (ids.includes(id)) return dedupe(ids);
  return dedupe([...ids, id]);
}

/**
 * Remove an id.
 *
 * @param {string[]} ids current ids
 * @param {string} id id to remove
 * @returns {string[]} new list
 */
export function removeSaved(ids, id) {
  return ids.filter((entry) => entry !== id);
}

/**
 * Resolve saved ids against the guidance currently loaded.
 *
 * An id that no longer matches anything is dropped from the result, so the
 * Profile never offers an entry it cannot open. The caller decides whether to
 * also prune it from storage.
 *
 * @param {string[]} ids
 * @param {(id: string) => object|undefined} getCard
 * @returns {Array<{id: string, card: object}>}
 */
export function resolveSaved(ids, getCard) {
  if (!Array.isArray(ids) || typeof getCard !== 'function') return [];
  const out = [];
  for (const id of ids) {
    const card = getCard(id);
    if (card) out.push({ id, card });
  }
  return out;
}
