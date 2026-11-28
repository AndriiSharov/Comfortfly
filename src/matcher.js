/**
 * Deterministic question matcher.
 *
 * No model, no network, no randomness: identical input always produces
 * identical output, which is what makes the decline and ambiguity paths
 * testable. Pure ESM so the browser and `node --test` share one implementation.
 */

const WORD_WEIGHT = 1;
const PHRASE_WEIGHT = 3;
/** Two intents within this margin are treated as a genuine tie, not a ranking. */
const AMBIGUITY_MARGIN = 0;

const FLIGHT_NUMBER_PATTERN = /\b[a-z]{2}\s?\d{2,4}\b/;

export function normalize(text) {
  return ` ${String(text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()} `;
}

/**
 * Reduce a search query or a haystack to letters, digits and single spaces.
 *
 * Substring search without this compares raw text, so any punctuation the
 * passenger types can never be found: "c13." does not occur inside
 * "gate t1 c l2 c13" even though "c13" does. A trailing full stop after a gate
 * code - the way people finish a sentence - returned zero results and told the
 * passenger no such place existed.
 *
 * Folding both the query and the haystack the same way keeps partial matching
 * ("pharm" still finds "pharmacy") while making punctuation irrelevant, and it
 * never turns an all-punctuation query into a false "no matches" - that returns
 * an empty string, which every caller reads as "no filter".
 */
export function searchTerms(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function scoreIntent(intent, paddedQuery) {
  let score = 0;
  const matched = [];
  for (const keyword of intent.keywords ?? []) {
    const phrase = normalize(keyword).trim();
    if (!phrase) continue;
    const weight = phrase.includes(' ') ? PHRASE_WEIGHT : WORD_WEIGHT;
    if (paddedQuery.includes(` ${phrase} `)) {
      score += weight;
      matched.push(keyword);
    }
  }
  return { intent, score, matched };
}

function rank(intents, paddedQuery) {
  return intents
    .map((intent) => scoreIntent(intent, paddedQuery))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.intent.id.localeCompare(b.intent.id));
}

function describe(entry) {
  return { id: entry.intent.id, label: entry.intent.label, matched: entry.matched };
}

/**
 * @param {string} question raw passenger wording
 * @param {{intents: Array}} intentTable parsed data/intents.json
 * @returns {{kind:'answer'|'ambiguous'|'unsupported'|'out-of-scope'|'no-match', ...}}
 */
export function matchQuestion(question, intentTable) {
  const paddedQuery = normalize(question);
  const all = intentTable.intents ?? [];
  const supported = all.filter((intent) => intent.supported);
  const unsupported = all.filter((intent) => !intent.supported);

  if (paddedQuery.trim() === '') {
    return { kind: 'no-match', question, reason: 'empty-question' };
  }

  const supportedRanked = rank(supported, paddedQuery);
  const unsupportedRanked = rank(unsupported, paddedQuery);

  const flightNumber = paddedQuery.match(FLIGHT_NUMBER_PATTERN);
  if (flightNumber) {
    const label = `flight number ${flightNumber[0].trim().toUpperCase()}`;
    const flightIntent = supportedRanked.find((entry) => entry.intent.id === 'flight-status');
    if (flightIntent) {
      flightIntent.score += PHRASE_WEIGHT;
      flightIntent.matched.push(label);
      supportedRanked.sort((a, b) => b.score - a.score || a.intent.id.localeCompare(b.intent.id));
    } else if (!supportedRanked.length && !unsupportedRanked.length) {
      // A bare flight number ("What about LH 400?", "LH400 status please") is a
      // flight-status question even though no keyword matched. It is only added
      // when nothing else matched at all, so genuine topical wording ("visa for
      // LH 400") is never displaced and existing routing is unchanged.
      const intent = supported.find((entry) => entry.id === 'flight-status');
      if (intent) {
        supportedRanked.push({ intent, score: WORD_WEIGHT, matched: [label] });
      }
    }
  }

  const bestSupported = supportedRanked[0];
  const bestUnsupported = unsupportedRanked[0];

  // An out-of-scope topic only wins when it is at least as strong as any
  // in-scope hit, so "pharmacy for my symptoms" still reaches the pharmacy.
  if (bestUnsupported && (!bestSupported || bestUnsupported.score >= bestSupported.score)) {
    return {
      kind: 'out-of-scope',
      question,
      intentId: bestUnsupported.intent.id,
      label: bestUnsupported.intent.label,
      reason: bestUnsupported.intent.reason,
      matched: bestUnsupported.matched,
    };
  }

  if (!bestSupported) {
    return { kind: 'no-match', question, reason: 'no-intent-matched' };
  }

  const runnerUp = supportedRanked[1];
  if (runnerUp && bestSupported.score - runnerUp.score <= AMBIGUITY_MARGIN) {
    const clash = bestSupported.intent.id.localeCompare(runnerUp.intent.id) > 0;
    const [first, second] = clash ? [runnerUp, bestSupported] : [bestSupported, runnerUp];
    return {
      kind: 'ambiguous',
      question,
      candidates: [describe(first), describe(second)],
      matched: bestSupported.matched,
    };
  }

  return {
    kind: 'answer',
    question,
    intentId: bestSupported.intent.id,
    answerId: bestSupported.intent.answerId,
    label: bestSupported.intent.label,
    matched: bestSupported.matched,
    score: bestSupported.score,
  };
}

/** Example questions used for the empty state and for decline fallbacks. */
export function suggestions(intentTable, limit = 6) {
  return (intentTable.intents ?? [])
    .filter((intent) => intent.supported && intent.exampleQuestions?.length)
    .slice(0, limit)
    .map((intent) => ({ intentId: intent.id, text: intent.exampleQuestions[0] }));
}
