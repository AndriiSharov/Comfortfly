/**
 * The footer used to say "Nothing here is stored or sent anywhere", which was
 * true before Profile existed and became false the moment profile.js started
 * writing to localStorage. A privacy claim that contradicts the code is a
 * trust defect, not a copy nit, so it is pinned here rather than left to review.
 *
 * These are text assertions on purpose: the claim and the storage calls live in
 * different files, and this is the only cheap way to notice them disagree.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (p) => readFile(new URL(`../${p}`, import.meta.url), 'utf8');

test('the footer does not claim nothing is stored', async () => {
  const html = await read('src/index.html');
  assert.doesNotMatch(html, /Nothing here is stored/i,
    'Profile persists to localStorage, so this claim is false');
});

test('the footer says where a profile and saved answers are kept', async () => {
  const html = await read('src/index.html');
  assert.match(html, /stay in this browser/i,
    'the visitor has to be told the data is kept locally');
  assert.match(html, /Nothing is sent anywhere/i,
    'the true half of the old claim should survive');
});

test('the storage claim matches whether the code actually stores', async () => {
  const html = await read('src/index.html');
  const modules = ['src/profile.js', 'src/savedAnswers.js', 'src/staff.js'];
  let stores = false;
  for (const file of modules) {
    const src = await read(file);
    if (/localStorage|sessionStorage|indexedDB/.test(src)) stores = true;
  }
  const claimsNothingStored = /nothing[^.]*is stored/i.test(html);
  assert.equal(claimsNothingStored, !stores,
    stores
      ? 'a module persists data, so the page must not claim it stores nothing'
      : 'the page over-qualifies: no module persists anything');
});
