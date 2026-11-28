import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { auditShell, formatProblems } from '../src/routeCheck.js';

const ROOT = path.join(import.meta.dirname, '..');
const read = (relative) => readFile(path.join(ROOT, relative), 'utf8');

const serverSource = await read('server.js');
const html = await read('src/index.html');
const appSource = await read('src/app.js');
const css = await read('src/styles.css');

/** The routes server.js actually serves, parsed from STATIC_FILES. */
function staticRoutes() {
  const start = serverSource.indexOf('const STATIC_FILES');
  assert.ok(start > -1, 'server.js must declare STATIC_FILES');
  const open = serverSource.indexOf('{', start);
  const end = serverSource.indexOf('\n};', open);
  const block = serverSource.slice(open, end);
  const routes = new Map();
  for (const match of block.matchAll(/'(\/[^']*)':\s*\['([^']*)'/g)) {
    routes.set(match[1], match[2]);
  }
  return routes;
}

/* -------------------------------------- the release blocker that shipped */

test('a missing optional module must not stop the entry script from running', () => {
  // The regression: app.js used a *static* import of /profile.js. The browser
  // resolves static imports before it executes a single line of app.js, so a
  // 404 on /profile.js left the board empty and every click dead. Loading it
  // dynamically is what makes the failure survivable.
  assert.ok(!/^import[^\n]*from\s+'\/profile\.js'/m.test(appSource),
    'app.js must not statically import /profile.js - one 404 would blank the whole app');

  assert.match(appSource, /await import\('\/profile\.js'\)/,
    'app.js must load /profile.js through a dynamic import so it can catch failure');
  assert.match(appSource, /\.catch\(/,
    'the dynamic import must handle failure rather than rejecting');
});

test('every optional module call is guarded against the module being absent', () => {
  // A dynamic import that resolves to null still leaves the call sites to be
  // written. Each one must tolerate a missing module instead of throwing.
  for (const call of ['initProfile', 'openProfile', 'closeProfile']) {
    assert.match(appSource, new RegExp(`${call}\\?(?:\\.)?\\(`),
      `${call} must be called optionally, because the module may not have loaded`);
  }
});

test('the Profile button explains itself when the module is missing', () => {
  assert.match(appSource, /Profile is unavailable/,
    'a broken Profile control must say so in the live region rather than doing nothing visible');
});

/* ----------------------------------------- the stale-server class of bug */

test('the audit reports a shell reference the server does not serve', () => {
  const problems = auditShell({
    html: '<script type="module" src="/app.js"></script><script type="module" src="/profile.js"></script>',
    routes: new Map([['/app.js', 'src/app.js']]),
    exists: () => true,
  });
  assert.equal(problems.length, 1, 'exactly the unserved reference must be reported');
  assert.equal(problems[0].code, 'unserved_reference');
  assert.equal(problems[0].subject, '/profile.js');
});

test('the audit passes when the shell and the allowlist agree', () => {
  const routes = staticRoutes();
  const problems = auditShell({ html, routes, exists: () => true });
  assert.deepEqual(problems, [],
    'the shipped shell must reference only routes this server serves');
});

test('the audit reports a route whose file is missing', () => {
  const problems = auditShell({
    html: '<script src="/ghost.js"></script>',
    routes: new Map([['/ghost.js', 'src/ghost.js']]),
    exists: () => false,
  });
  assert.ok(problems.some((problem) => problem.code === 'missing_file'),
    'a route pointing at an absent file must be reported');
});

test('the audit ignores external URLs and fragment links', () => {
  const problems = auditShell({
    html: '<a href="#question-input">skip</a><a href="https://example.com/x">external</a>',
    routes: new Map(),
    exists: () => true,
  });
  assert.deepEqual(problems, [], 'only same-origin absolute paths are this server\'s job');
});

test('the audit runs at startup, where a stale process can be caught', () => {
  // Reading server.js as text - which every other test does - cannot observe a
  // process started before the allowlist changed. Only in-process code can.
  assert.match(serverSource, /auditStaticShell\(\)/,
    'server.js must run the static audit when it starts listening');
  assert.match(serverSource, /console\.warn/,
    'the audit must warn loudly rather than fail silently');
});

test('the warning names the cause and the remedy', () => {
  const text = formatProblems([
    { code: 'unserved_reference', subject: '/profile.js', detail: 'the shell references /profile.js' },
  ]);
  assert.match(text, /Restart the server/, 'the warning must tell the operator how to fix it');
  assert.match(text, /\/profile\.js/, 'the warning must name the offending route');
});

/* ------------------------------------------------- an honest empty board */

test('a failed flight request is reported in the board, not left blank', () => {
  // Before the fix a thrown fetch escaped as an unhandled rejection, leaving a
  // header with no rows and no explanation.
  assert.match(appSource, /function reportBoardUnavailable/,
    'the board needs a single honest path for "could not load"');
  assert.match(appSource, /No fallback data is invented/,
    'the failure text must refuse to invent rows');
  assert.match(appSource, /official board/, 'the failure text must keep the verification route');
});

test('the flight request is wrapped so a network throw is handled', () => {
  const block = appSource.slice(
    appSource.indexOf('async function showFlightPanel'),
    appSource.indexOf('/* ---------- board search'),
  );
  assert.match(block, /try\s*\{[\s\S]*await fetch\('\/api\/flights/,
    'the flights fetch must be inside a try block so a dead server is survivable');
});

test('the shell offers a non-JavaScript route to the official board', () => {
  assert.match(html, /<noscript>/, 'a script failure must not leave the passenger with nothing');
  const noscript = html.slice(html.indexOf('<noscript'), html.indexOf('</noscript>'));
  assert.match(noscript, /frankfurt-airport\.com/,
    'the noscript fallback must link to the official Frankfurt board');
});

/* --------------------------------- the hidden attribute must really hide */

test('the stylesheet makes the hidden attribute beat a component display rule', () => {
  // Second defect found by driving the failure path: app.js sets
  // #fixture-picker.hidden = true, but .fixture-picker { display: flex }
  // outranks the browser default for [hidden], so an empty picker stayed
  // visible on screen after the flight source failed.
  assert.match(css, /\[hidden\]\s*\{\s*display:\s*none\s*!important;?\s*\}/,
    'a global [hidden] rule is needed because component display rules win otherwise');
});

test('the [hidden] rule is load-bearing, not decoration', () => {
  // The !important is only justified if a component rule would otherwise win.
  // .fixture-picker does, which is exactly the bug; assert both halves so the
  // guard cannot be dropped as "redundant" by a future tidy-up.
  assert.match(css, /\.fixture-picker\s*\{[^}]*display\s*:\s*flex/,
    'the picker carries its own display rule, which is what defeated [hidden]');
  assert.match(css, /\[hidden\]\s*\{\s*display:\s*none\s*!important/,
    'so the global rule must outrank it');
  assert.match(appSource, /el\('fixture-picker'\)\.hidden/,
    'the picker really is hidden through the attribute, so the override is live');
});

test('the failure path hides the picker and the show-more button', () => {
  const block = appSource.slice(
    appSource.indexOf('function reportBoardUnavailable'),
    appSource.indexOf('async function showFlightPanel'),
  );
  assert.match(block, /el\('fixture-picker'\)\.hidden = true/,
    'the example picker has nothing to offer when the board failed');
  assert.match(block, /el\('board-more'\)\.hidden = true/,
    'Show more must not offer rows that do not exist');
});