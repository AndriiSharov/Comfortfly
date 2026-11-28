/**
 * Startup self-audit for the static shell.
 *
 * Why this exists: the release blocker was a browser asking for `/profile.js`
 * and getting a 404, because the running server had been started before that
 * route was added to STATIC_FILES. The whole app went blank - one missing file
 * took the departure board and every button with it.
 *
 * The test suite could not see it because every test reads `server.js` as text
 * or spawns a brand-new server from the same checkout. Neither observes a
 * long-running process whose allowlist has gone stale. This audit runs inside
 * the process that actually serves traffic, so a shell that references a route
 * the server does not serve is reported where the mistake is made.
 */

/**
 * Compare the references in the shell against the routes the server serves.
 *
 * @param {object} options
 * @param {string} options.html        Raw HTML of the app shell.
 * @param {object} options.routes      The STATIC_FILES map (route -> [file, type]).
 * @param {(file: string) => boolean} options.exists  Checks a file exists on disk.
 * @returns {Array<{code: string, subject: string, detail: string}>} problems
 */
export function auditShell({ html, routes, exists }) {
  const problems = [];

  // Accept both the STATIC_FILES object literal and a Map, so tests can build
  // an allowlist without reproducing the exact server shape.
  const entries = routes instanceof Map
    ? [...routes.entries()].map(([route, file]) => [route, [file]])
    : Object.entries(routes);

  const references = new Set(
    [...String(html).matchAll(/(?:src|href)="(\/[^"]*)"/g)].map((match) => match[1]),
  );

  const served = new Set(entries.map(([route]) => route));

  for (const reference of references) {
    if (reference === '/' || reference.startsWith('/#')) continue;
    if (served.has(reference)) continue;
    problems.push({
      code: 'unserved_reference',
      subject: reference,
      detail: `the shell references ${reference} but STATIC_FILES has no route for it, so the browser will get a 404`,
    });
  }

  for (const [route, entry] of entries) {
    const file = entry && entry[0];
    if (!file) {
      problems.push({
        code: 'empty_route',
        subject: route,
        detail: `${route} declares no file`,
      });
      continue;
    }
    if (!exists(file)) {
      problems.push({
        code: 'missing_file',
        subject: route,
        detail: `${route} serves ${file}, which is not on disk`,
      });
    }
  }

  return problems;
}

/** Format audit problems as a banner that is hard to miss in a terminal. */
export function formatProblems(problems) {
  const lines = problems.map((problem) => `  - [${problem.code}] ${problem.detail}`);
  return [
    '',
    '================================================================',
    ' WARNING: this server cannot serve the whole app shell',
    ' The page will load but parts of it will not work.',
    ' Restart the server after changing server.js or src/.',
    ...lines,
    '================================================================',
    '',
  ].join('\n');
}
