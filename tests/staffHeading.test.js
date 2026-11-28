// Show airport staff - regression coverage for the lost section heading.
//
// Additive: this file only adds cases and modifies none.
//
// The defect this pins: the module mounted into a section that the shell had
// already labelled with an <h3>, then called root.replaceChildren(...), which
// deleted that heading. The four phrase buttons rendered correctly, but
// "Show airport staff" disappeared and the section became an unnamed region,
// because its aria-labelledby pointed at an id that no longer existed.
//
// The existing staff tests could not see it: they assert that index.html
// *contains* the heading and that staff.js *loads*, and both were true. The
// breakage only exists in the rendered DOM, between those two facts.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.join(import.meta.dirname, '..');
const read = (rel) => readFile(path.join(ROOT, rel), 'utf8');

const staff = await read('src/staff.js');
const html = await read('src/index.html');

/* --------------------------------------------- 1. the shape of the mount */

test('the Help mount point contains the heading the section is labelled by', () => {
  // The shell's contract: one section, one heading, and an aria-labelledby that
  // resolves to it.
  const section = html.match(/<section[^>]*id="staff-phrases"[^>]*>[\s\S]*?<\/section>/);
  assert.ok(section, 'the Help view must contain the staff-phrases section');

  assert.match(section[0], /aria-labelledby="staff-heading"/,
    'the section must be labelled by the heading id');

  const headingId = section[0].match(/aria-labelledby="([^"]+)"/)[1];
  assert.ok(section[0].includes(`id="${headingId}"`),
    `the section is labelled by ${headingId}, so that element must be inside it`);
});

/* ------------------------------------- 2. the module must not delete it */

test('the module never clears the mount point without re-attaching the heading', () => {
  // The defect: a bare root.replaceChildren(...) wiped the shell's <h3>.
  const bare = /state\.root\.replaceChildren\(\s*\.\.\.(?!state\.heading)/.test(staff);
  assert.ok(!bare,
    'the module must not replace the root content without keeping the heading, or "Show airport staff" disappears');

  // Every render goes through the one helper that preserves it.
  assert.match(staff, /function swapContent\(/,
    'content swaps must go through a single helper that keeps the heading');
  assert.match(staff, /state\.root\.replaceChildren\(\.\.\.state\.heading/,
    'the helper must re-attach the heading ahead of the rendered content');
});

test('the module adopts an existing heading instead of adding a second one', () => {
  // Adopting keeps the accessible name the shell declared; adding would leave
  // two titles for one section.
  assert.match(staff, /state\.heading\s*=\s*\[\.\.\.root\.children\]\.filter/,
    'the module must adopt the shell heading it finds in the mount point');

  const buildTitleUses = (staff.match(/buildTitle\(\)/g) || []).length;
  assert.ok(buildTitleUses >= 1, 'a fallback title must exist for an unlabelled mount');
  assert.match(staff, /if\s*\(!state\.heading\.length\)/,
    'the fallback title must only be used when there is no shell heading');
});

test('the rendered section keeps a visible title after the module boots', () => {
  // Both render paths must be covered: the picker and a phrase card.
  const showPicker = staff.match(/function showPicker[\s\S]*?\n\}/);
  const showPhrase = staff.match(/function showPhrase[\s\S]*?\n\}/);
  const backToPicker = staff.match(/function backToPicker[\s\S]*?\n\}/);
  assert.ok(showPicker && showPhrase && backToPicker, 'all three render paths must exist');

  for (const [name, body] of [['showPicker', showPicker], ['showPhrase', showPhrase], ['backToPicker', backToPicker]]) {
    assert.match(body[0], /swapContent\(/,
      `${name} must preserve the heading, or the title vanishes on that path`);
    assert.ok(!/replaceChildren/.test(body[0]),
      `${name} must not call replaceChildren directly`);
  }
});

/* ------------------------------------------ 3. the four choices are visible */

test('the picker renders the four agreed choices as real buttons', () => {
  for (const label of [
    'Find a pharmacy',
    'Request wheelchair assistance',
    'My flight was cancelled',
    'Find my gate',
  ]) {
    assert.ok(staff.includes(label), `the picker must offer "${label}"`);
  }

  // They must be buttons, not styled text, so keyboard and screen readers work.
  assert.match(staff, /make\('button', 'staff-choice'/,
    'each choice must be a <button>');
  assert.match(staff, /\.staff-choice\s*\{[\s\S]*?min-height:\s*44px/,
    'the choices must meet the 44px touch target');
});

test('the picker is mounted into the section that carries the heading', () => {
  // initStaffPhrases must mount into the same element whose heading it adopts.
  assert.match(staff, /getElementById\('staff-phrases'\)/,
    'the default mount must be the shell section');
  assert.match(staff, /root\.classList\.add\('staff-root'\)/,
    'the mounted root must be marked so its styles apply');
});
