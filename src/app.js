import { matchQuestion, suggestions } from '/matcher.js';

const state = { cards: new Map(), intents: null, flights: null, activeFixture: null };

const OFFICIAL_BOARD_URL = 'https://www.frankfurt-airport.com/en/flights-and-transfer/departures.html';

const el = (id) => document.getElementById(id);
const result = el('result');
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
      // hook CSS relies on (previously left every card with the default border).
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
function focusResult() {
  const target = result.querySelector('.answer-card, .decline-card');
  if (!target) return;
  target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: false });
  target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
}

function renderAnswer(card) {
  const fragment = document.createDocumentFragment();
  const status = card.informationStatus;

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

  fragment.append(section('Sources',
    sourceList(card.sources),
    card.verificationRoute
      ? h('p', { class: 'verify-line' },
        h('span', { text: 'Verify yourself: ' }),
        h('a', {
          href: card.verificationRoute.url,
          target: '_blank',
          rel: 'noopener noreferrer',
          text: card.verificationRoute.label,
        }),
        card.verificationRoute.note ? h('span', { class: 'verify-note', text: ` ${card.verificationRoute.note}` }) : null)
      : null,
  ));

  return fragment;
}

function showDecline({ title, body, extra }) {
  result.replaceChildren(h('article', { class: 'decline-card' },
    h('h2', { text: title }),
    h('p', { text: body }),
    extra ?? null,
    h('p', { class: 'decline-next', text: 'The most reliable next step at the airport is a staffed Service Point in Terminal 1, Area B, Level 2, open daily 06:00-22:00.' }),
    h('p', { class: 'decline-source' },
      h('a', {
        href: 'https://www.frankfurt-airport.com/en/locations/i/informationsschalter/service-point-t1.html',
        target: '_blank',
        rel: 'noopener noreferrer',
        text: 'Fraport: Service Point, Terminal 1, Area B, Level 2',
      }),
      h('span', { class: 'publisher', text: ' - Fraport AG, checked 2026-11-28, page updated 2026-10-23' }),
    ),
  ));
  el('flight-panel').hidden = true;
  focusResult();
}

async function ask(question) {
  const match = matchQuestion(question, state.intents);
  live.textContent = '';

  if (match.kind === 'answer') {
    const card = state.cards.get(match.answerId);
    if (!card) {
      showDecline({
        title: 'That topic is listed but has no verified answer yet',
        body: 'The prototype routes this question to an answer that was not loaded, so it shows nothing rather than a guess.',
      });
      return;
    }
    result.replaceChildren(renderAnswer(card));
    live.textContent = `${card.question} - status: ${STATUS_LABEL[card.informationStatus]}.`;
    if (card.intent === 'flight-status') {
      await showFlightPanel();
    } else {
      el('flight-panel').hidden = true;
    }
    if (card.intent === 'cancellation') {
      result.append(h('p', { class: 'handoff-note', text: 'Related: this prototype also documents what care a delay triggers, using the same source.' }));
    }
    focusResult();
    return;
  }

  if (match.kind === 'ambiguous') {
    const links = match.candidates.map((candidate) => {
      const intent = state.intents.intents.find((i) => i.id === candidate.id);
      return h('button', {
        type: 'button',
        class: 'chip',
        text: intent?.exampleQuestions?.[0] ?? candidate.label,
      });
    });
    links.forEach((button, index) => button.addEventListener('click', () => {
      el('question-input').value = button.textContent;
      ask(button.textContent);
    }));
    showDecline({
      title: 'That question could mean more than one thing',
      body: `Your wording matched ${match.candidates.map((c) => `"${c.label}"`).join(' and ')} equally well, so the prototype will not pick for you. Which one did you mean?`,
      extra: h('div', { class: 'chips' }, links),
    });
    live.textContent = 'The question is ambiguous. Please choose one of the two options.';
    return;
  }

  if (match.kind === 'out-of-scope') {
    showDecline({
      title: `Not answered: ${match.label}`,
      body: match.reason,
    });
    live.textContent = `This topic is out of scope: ${match.label}.`;
    return;
  }

  showDecline({
    title: 'This prototype does not have a verified answer for that',
    body: 'Nothing matched a topic that has been checked against an official source. Rather than improvise, it stops here. Try one of the example questions, or ask a staffed Service Point.',
  });
  live.textContent = 'No verified answer for that question.';
}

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

  box.replaceChildren(...[
    h('p', { class: 'flight-headline' },
      h('strong', { text: flight.flightNumber }),
      ` ${flight.airline} \u00b7 ${flight.route} \u00b7 scheduled ${new Date(flight.scheduledDeparture).toLocaleString('en-GB', { timeZone: 'Europe/Berlin', dateStyle: 'medium', timeStyle: 'short' })} (Berlin time)`),
    h('div', { class: 'flight-grid' },
      flightField('Status', flight.status, ageText),
      flightField('Terminal', flight.terminal ? `Terminal ${flight.terminal}` : null, flight.checkInArea),
      flightField('Gate', gateValue, flight.gateStatus),
      flightField('Boarding', flight.boarding, flight.boarding
        ? null
        : flight.status === 'cancelled' ? 'not applicable' : 'Not published yet'),
    ),
    problems.length
      ? h('ul', { class: 'flight-problems' }, problems.map((p) => h('li', { text: p })))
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

async function showFlightPanel() {
  const panel = el('flight-panel');
  panel.hidden = false;
  // The official board is the only safe route when the feed fails, so it is set
  // before any fetch that might fail.
  el('official-board').href = OFFICIAL_BOARD_URL;
  if (!state.flights) {
    const response = await fetch('/api/flights?mode=simulated');
    if (!response.ok) {
      const detail = await response.json().catch(() => ({}));
      const reason = String(detail.message ?? `HTTP ${response.status}`).replace(/\.$/, '');
      el('sim-warning').textContent = 'Simulated demo data withheld because the flight source failed.';
      el('fixture-picker').hidden = true;
      el('flight-detail').replaceChildren(h('p', { class: 'flight-problems', text: `Flight data source failed: ${reason}. No fallback data is invented - use the official board.` }));
      return;
    }
    state.flights = await response.json();
    el('fixture-picker').hidden = false;
    el('sim-warning').textContent = state.flights.disclaimer;
    el('official-board').href = state.flights.officialBoardUrl;
    const select = el('fixture-select');
    select.replaceChildren(...state.flights.flights.map((flight) => h('option', {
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
  }
  el('fixture-select').value = state.activeFixture.id;
  renderFlight(state.activeFixture, state.flights);
}

function renderCoverage() {
  const supported = state.intents.intents.filter((i) => i.supported);
  const unsupported = state.intents.intents.filter((i) => !i.supported);
  el('supported-list').replaceChildren(...supported.map((i) => h('li', { text: i.label })));
  el('unsupported-list').replaceChildren(...unsupported.map((i) => h('li', {},
    h('strong', { text: i.label }), h('span', { text: ` - ${i.reason}` }))));
}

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

async function boot() {
  const [cardsResponse, intentsResponse] = await Promise.all([
    fetch('/api/answers'),
    fetch('/api/intents'),
  ]);
  const cards = await cardsResponse.json();
  state.intents = await intentsResponse.json();
  for (const card of cards.cards) state.cards.set(card.id, card);
  renderTopicCount(cards.cards);

  renderCoverage();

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

  el('ask-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const question = el('question-input').value;
    if (!question.trim()) return;
    ask(question);
  });

  live.textContent = 'Ready. Ask a question or choose an example.';
}

boot().catch((error) => {
  showDecline({
    title: 'The prototype could not load its verified content',
    body: `Loading failed: ${error.message}. No answer is invented when content is missing.`,
  });
});
