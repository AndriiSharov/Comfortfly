// Profile view behaviour, extracted from the shell.
//
// Owned by Agent 3. The shell keeps the #profile-panel markup and the
// #profile-button wiring; this module owns the logic: the photo-and-details
// layout, the edit form, image validation and resize, local persistence, and
// open/close focus handling.
//
// Two hard constraints from docs/HANDOFF-DEPARTURES.md:
//   1. Invent nothing. There is no account, no sign-in and no saved bookings.
//      Every field here is either typed by the person using this browser or is
//      empty. Nothing is prefilled with pretend data.
//   2. Details are kept in THIS BROWSER only, and the view says so once.
//
// No innerHTML anywhere: all text goes in as text nodes.

// Saved answers are a separate concern with its own storage key and its own
// pure rule set, so the logic lives in /savedAnswers.js and is unit-tested
// without a browser. The Profile owns showing them; the shared answer
// renderer in app.js owns the save control.
import {
  SAVED_KEY,
  isSaveable,
  titleFor,
  readSaved,
  writeSaved,
  addSaved,
  removeSaved,
  resolveSaved,
  unsaveableReason,
} from '/savedAnswers.js';

const STORAGE_KEY = 'comfortfly.profile.v1';


/** Limits for an uploaded photo. Generous enough for a phone camera, small
 *  enough that localStorage (about 5 MB per origin) cannot be exhausted. */
const MAX_SOURCE_BYTES = 5 * 1024 * 1024;     // 5 MB as picked from the device
const MAX_STORED_BYTES = 180 * 1024;          // resized copy we actually keep
const AVATAR_EDGE = 256;                      // px, longest side of stored copy
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const state = {
  data: emptyProfile(),
  editing: false,
  draft: null,
  previousView: 'departures',
  wired: false,
};

let refs = {};

function emptyProfile() {
  return { firstName: '', lastName: '', email: '', photo: null, updatedAt: null };
}

/* ------------------------------------------------------------------ storage */

function readStored() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyProfile();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return emptyProfile();
    return {
      firstName: typeof parsed.firstName === 'string' ? parsed.firstName : '',
      lastName: typeof parsed.lastName === 'string' ? parsed.lastName : '',
      email: typeof parsed.email === 'string' ? parsed.email : '',
      photo: typeof parsed.photo === 'string' && parsed.photo.startsWith('data:image/')
        ? parsed.photo
        : null,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    // Corrupt or unavailable storage must not break the view.
    return emptyProfile();
  }
}

function writeStored(profile) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    return true;
  } catch {
    // Quota exceeded or storage blocked. The caller reports it honestly.
    return false;
  }
}

/* --------------------------------------------------------------- formatting */

function displayName(profile) {
  return [profile.firstName, profile.lastName].filter(Boolean).join(' ').trim();
}

function initialsOf(profile) {
  const first = profile.firstName.trim().charAt(0);
  const last = profile.lastName.trim().charAt(0);
  const joined = (first + last).toUpperCase();
  return joined || '';
}

function hasDetails(profile) {
  return Boolean(displayName(profile) || profile.photo || profile.email);
}

/* ------------------------------------------------------------ image resize  */

/** Turn a picked File into a small JPEG data URL, or throw a readable error. */
async function preparePhoto(file) {
  if (!file) throw new ProfileError('No file was chosen.');

  if (!ACCEPTED_TYPES.includes(file.type)) {
    throw new ProfileError(
      'That file is not an image we can use. Choose a JPEG, PNG or WebP photo.',
    );
  }
  if (file.size > MAX_SOURCE_BYTES) {
    throw new ProfileError(
      `That photo is ${(file.size / (1024 * 1024)).toFixed(1)} MB, which is over the 5 MB limit. Choose a smaller photo.`,
    );
  }

  // Decoding is the only reliable way to know the bytes really are an image:
  // the extension and even the MIME type can lie.
  let bitmap = null;
  try {
    bitmap = await decodeImage(file);
  } catch {
    throw new ProfileError(
      'That file could not be read as an image. It may be damaged or not really a photo.',
    );
  }

  const scale = Math.min(1, AVATAR_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new ProfileError('This browser could not process the photo.');
  ctx.drawImage(bitmap, 0, 0, width, height);
  if (typeof bitmap.close === 'function') bitmap.close();

  // Step quality down until the stored copy fits the budget, so a large photo
  // never silently fails to save later.
  let dataUrl = canvas.toDataURL('image/jpeg', 0.82);
  let quality = 0.82;
  while (estimatedBytes(dataUrl) > MAX_STORED_BYTES && quality > 0.3) {
    quality -= 0.12;
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }
  if (estimatedBytes(dataUrl) > MAX_STORED_BYTES) {
    throw new ProfileError(
      'That photo could not be compressed enough to keep on this device. Try a simpler or smaller image.',
    );
  }
  return dataUrl;
}

function decodeImage(file) {
  if (typeof window.createImageBitmap === 'function') {
    return window.createImageBitmap(file);
  }
  // Fallback for browsers without createImageBitmap.
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('decode failed')); };
    img.src = url;
  });
}

/** data: URLs are base64, so 4 chars carry 3 bytes. */
function estimatedBytes(dataUrl) {
  const comma = dataUrl.indexOf(',');
  if (comma < 0) return Infinity;
  return Math.floor((dataUrl.length - comma - 1) * 0.75);
}

class ProfileError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ProfileError';
  }
}

/* ------------------------------------------------------------------- render */

/** Build the profile UI inside the shell's panel. Idempotent. */
function render() {
  const { panel } = refs;
  if (!panel) return;

  const inner = panel.querySelector('.view-inner') || panel;

  // The shell owns content in this panel that is not ours - the view title,
  // the coverage lists and the sourced-topic counts. Detach and restore them
  // around the rebuild instead of deleting another owner's markup.
  const titleEl = inner.querySelector('.view-title');
  const foreign = [...inner.children].filter(
    (node) => node !== titleEl && !isOwnNode(node),
  );

  const back = refs.back;
  while (inner.firstChild) inner.removeChild(inner.firstChild);
  if (back) inner.append(back);

  inner.append(renderHeading(titleEl));
  inner.append(renderCard());
  inner.append(renderSavedAnswers());
  inner.append(renderStorageNote());

  for (const node of foreign) inner.append(node);

  inner.append(renderScopeNote());
}

/** Nodes this module created carry a .pf- class or a profile-* id. */
function isOwnNode(node) {
  if (node.id && node.id.startsWith('profile-')) return true;
  if (typeof node.className === 'string') {
    return node.className.split(/\s+/).some((name) => name.startsWith('pf-'));
  }
  return false;
}

function renderHeading(existing) {
  // The shell already ships the view title inside this panel. Reuse that node
  // rather than adding a second <h2>Profile</h2>, which would give the region
  // two headings with the same text.
  if (existing) {
    existing.classList.add('pf-title');
    return existing;
  }
  const title = document.createElement('h2');
  title.className = 'view-title pf-title';
  title.textContent = 'Profile';
  return title;
}

function renderCard() {
  const card = document.createElement('div');
  card.className = 'pf-card';

  card.append(renderAvatarBlock());

  const details = document.createElement('div');
  details.className = 'pf-details';

  if (state.editing) {
    details.append(renderForm());
  } else {
    details.append(renderSummary());
  }
  card.append(details);
  return card;
}

function renderAvatarBlock() {
  const block = document.createElement('div');
  block.className = 'pf-avatar-block';
  block.append(buildAvatar(state.data, 'pf-avatar-large', 'pf-initials-large'));
  return block;
}

/** One avatar builder for both the header and the view. */
function buildAvatar(profile, className, initialsClass) {
  const wrap = document.createElement('span');
  wrap.className = className;

  if (profile.photo) {
    const img = document.createElement('img');
    img.src = profile.photo;
    img.alt = displayName(profile) ? `Photo of ${displayName(profile)}` : 'Profile photo';
    img.className = 'pf-avatar-img';
    wrap.append(img);
  } else {
    const initials = initialsOf(profile);
    if (initials) {
      const span = document.createElement('span');
      span.className = initialsClass;
      span.textContent = initials;
      span.setAttribute('aria-hidden', 'true');
      wrap.append(span);
    } else {
      // Empty profile: a person silhouette, the same idea as the header icon.
      wrap.append(personGlyph());
    }
  }
  return wrap;
}

function personGlyph() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('class', 'pf-glyph');
  for (const d of ['M12 12a4.2 4.2 0 1 0 0-8.4A4.2 4.2 0 0 0 12 12Z', 'M4.8 20.4a7.2 7.2 0 0 1 14.4 0']) {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '1.8');
    path.setAttribute('stroke-linecap', 'round');
    svg.append(path);
  }
  return svg;
}

function renderSummary() {
  const wrap = document.createElement('div');

  if (!hasDetails(state.data)) {
    // Empty profile: invite the name, offer the same edit action.
    const heading = document.createElement('p');
    heading.className = 'pf-empty-title';
    heading.textContent = 'Add your name';
    wrap.append(heading);

    const lede = document.createElement('p');
    lede.className = 'pf-empty-lede';
    lede.textContent = 'A name and a photo make this feel like your space. Both stay on this device.';
    wrap.append(lede);

    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'pf-primary';
    add.id = 'profile-add-name';
    add.textContent = 'Add your name';
    add.addEventListener('click', startEditing);
    wrap.append(add);

    return wrap;
  }

  const name = document.createElement('p');
  name.className = 'pf-name';
  name.id = 'profile-name';
  name.textContent = displayName(state.data) || 'Your profile';
  wrap.append(name);

  if (state.data.email) {
    const email = document.createElement('p');
    email.className = 'pf-email';
    email.textContent = state.data.email;
    wrap.append(email);
  }

  const edit = document.createElement('button');
  edit.type = 'button';
  edit.className = 'pf-secondary';
  edit.id = 'profile-edit';
  edit.textContent = 'Edit profile';
  edit.addEventListener('click', startEditing);
  wrap.append(edit);

  return wrap;
}

function renderForm() {
  const form = document.createElement('form');
  form.className = 'pf-form';
  form.id = 'profile-form';
  form.noValidate = true;
  form.addEventListener('submit', onSave);

  const row = document.createElement('div');
  row.className = 'pf-row';

  row.append(field('firstName', 'First name', 'given-name', 'text'));
  row.append(field('lastName', 'Last name', 'family-name', 'text'));
  form.append(row);

  const emailWrap = field('email', 'Email (optional)', 'email', 'email');
  emailWrap.classList.add('pf-field-full');
  form.append(emailWrap);

  form.append(renderPhotoControls());

  const error = document.createElement('p');
  error.className = 'pf-error';
  error.id = 'profile-error';
  error.setAttribute('role', 'alert');
  error.hidden = true;
  form.append(error);

  const actions = document.createElement('div');
  actions.className = 'pf-actions';

  const save = document.createElement('button');
  save.type = 'submit';
  save.className = 'pf-primary';
  save.id = 'profile-save';
  save.textContent = 'Save';

  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.className = 'pf-secondary';
  cancel.id = 'profile-cancel';
  cancel.textContent = 'Cancel';
  cancel.addEventListener('click', cancelEditing);

  actions.append(save, cancel);
  form.append(actions);
  return form;
}

function field(name, label, autocomplete, type) {
  const wrap = document.createElement('div');
  wrap.className = 'pf-field';

  const id = `profile-${name}`;
  const text = document.createElement('label');
  text.htmlFor = id;
  text.textContent = label;

  const input = document.createElement('input');
  input.id = id;
  input.name = name;
  input.type = type;
  input.autocomplete = autocomplete;
  input.className = 'pf-input';
  input.value = state.draft[name] || '';
  if (type === 'email') input.placeholder = 'you@example.com';

  wrap.append(text, input);
  return wrap;
}

function renderPhotoControls() {
  const wrap = document.createElement('div');
  wrap.className = 'pf-photo-controls';

  const preview = document.createElement('div');
  preview.className = 'pf-preview';
  preview.id = 'profile-photo-preview';
  preview.append(buildPreview(state.draft));

  const buttons = document.createElement('div');
  buttons.className = 'pf-photo-buttons';

  const label = document.createElement('label');
  label.className = 'pf-secondary pf-file-label';
  label.htmlFor = 'profile-photo-input';
  label.textContent = state.draft.photo ? 'Change photo' : 'Choose photo';

  const input = document.createElement('input');
  input.type = 'file';
  input.id = 'profile-photo-input';
  input.name = 'photo';
  input.accept = ACCEPTED_TYPES.join(',');
  input.className = 'pf-file-input visually-hidden';
  input.addEventListener('change', onPhotoChosen);

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'pf-secondary';
  remove.id = 'profile-photo-remove';
  remove.textContent = 'Remove photo';
  remove.hidden = !state.draft.photo;
  remove.addEventListener('click', onRemovePhoto);

  buttons.append(label, input, remove);
  wrap.append(preview, buttons);
  return wrap;
}

function buildPreview(draft) {
  const wrap = document.createElement('span');
  wrap.className = 'pf-avatar-preview';
  if (draft.photo) {
    const img = document.createElement('img');
    img.src = draft.photo;
    img.alt = 'Photo preview';
    img.className = 'pf-avatar-img';
    wrap.append(img);
  } else {
    const initials = initialsOf(draft);
    if (initials) {
      const span = document.createElement('span');
      span.className = 'pf-initials-preview';
      span.textContent = initials;
      span.setAttribute('aria-hidden', 'true');
      wrap.append(span);
    } else {
      wrap.append(personGlyph());
    }
  }
  return wrap;
}

function renderStorageNote() {
  const note = document.createElement('p');
  note.className = 'pf-storage-note';
  note.id = 'profile-storage-note';
  // Said exactly once, and it is true: localStorage on this device only.
  note.textContent =
    'Your details and photo are saved in this browser only. This version has no sign-in and does not sync to other devices or to the airport.';
  return note;
}

function renderScopeNote() {
  const note = document.createElement('p');
  note.className = 'profile-note pf-scope-note';
  // Honest scope, and it has to stay true of what this view actually does.
  note.textContent =
    'This is not a booking account. Comfortfly has no account, no sign-in and no saved bookings, and the only details kept are the ones you type here, on this device.';
  return note;
}

/* ---------------------------------------------------------- saved answers */

/**
 * Saved answer ids, resolved against the guidance currently loaded.
 *
 * The renderer supplies the lookup: app.js already holds every card in
 * `state.cards`. Looking the id up now - rather than caching the card at save
 * time - is what makes an edited answer show its latest wording.
 *
 * @returns {Array<{id: string, card: object}>}
 */
function savedEntries() {
  const ids = readSaved(window.localStorage);
  const getCard = typeof refs.getCard === 'function' ? refs.getCard : () => undefined;
  return resolveSaved(ids, getCard);
}

/** The "Saved answers" section, or nothing at all when the lookup is missing. */
function renderSavedAnswers() {
  const section = document.createElement('section');
  section.className = 'pf-saved';
  section.id = 'profile-saved';
  section.setAttribute('aria-labelledby', 'profile-saved-heading');

  const heading = document.createElement('h3');
  heading.className = 'pf-saved-heading';
  heading.id = 'profile-saved-heading';
  heading.textContent = 'Saved answers';
  section.append(heading);

  const entries = savedEntries();
  if (!entries.length) {
    const empty = document.createElement('p');
    empty.className = 'pf-saved-empty';
    // Two different situations, and they must not be confused. Nothing saved is
    // an empty list. Something saved that cannot be resolved means the guidance
    // has not loaded yet - telling the person "nothing saved" then would be a
    // false statement about their own data.
    const unresolved = readSaved(window.localStorage).length;
    empty.textContent = unresolved
      ? `${unresolved === 1 ? 'A saved answer' : `${unresolved} saved answers`} could not be loaded yet. Reopen Profile once the guidance has loaded.`
      : 'No saved answers yet. Choose "Save answer" on any guidance page to keep it here.';
    section.append(empty);
    return section;
  }

  const list = document.createElement('ul');
  list.className = 'pf-saved-list';
  for (const { id, card } of entries) {
    list.append(renderSavedItem(id, card));
  }
  section.append(list);

  // Reopened guidance lands here. It starts empty and hidden, so the list stays
  // scannable until someone actually asks to read a full answer.
  const detail = document.createElement('div');
  detail.className = 'pf-saved-detail';
  detail.hidden = true;
  section.append(detail);

  return section;
}

/** Attribute-selector-safe id. Ids are ours and simple, but do not depend on it. */
function cssEscape(value) {
  if (typeof window.CSS?.escape === 'function') return window.CSS.escape(value);
  return String(value).replace(/["\\]/g, '\\$&');
}

function renderSavedItem(id, card) {
  const item = document.createElement('li');
  item.className = 'pf-saved-item';
  item.dataset.answerId = id;

  const open = document.createElement('button');
  open.type = 'button';
  open.className = 'pf-saved-open';
  open.textContent = titleFor(card);

  // The reopen target is described by the guidance itself, so the button says
  // what status the answer carries before it is opened.
  const status = document.createElement('span');
  status.className = 'pf-saved-status';
  status.textContent = `Saved guidance \u00b7 ${card.informationStatus ?? 'unverified'}`;

  open.append(status);
  open.addEventListener('click', () => reopenSavedAnswer(id));

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'pf-saved-remove';
  remove.textContent = 'Remove';
  remove.setAttribute('aria-label', `Remove saved answer: ${titleFor(card)}`);
  remove.addEventListener('click', () => removeSavedAnswer(id));

  item.append(open, remove);
  return item;
}

/**
 * Reopen one saved answer inside Profile.
 *
 * The full guidance is rendered by the shared renderer in app.js, so sources,
 * the checked date and any uncertainty warning come with it. Nothing is
 * summarised here: a summary is what the saved list is for, and it is the
 * reason someone reopens the full text.
 */
function reopenSavedAnswer(id) {
  const getCard = typeof refs.getCard === 'function' ? refs.getCard : () => undefined;
  const card = getCard(id);
  if (!card) {
    // The answer is no longer part of the guidance this app ships. Say so
    // instead of leaving a button that does nothing.
    announce('That saved answer is no longer available. Remove it from the list.');
    return;
  }

  const panel = refs.panel;
  if (!panel) return;
  const inner = panel.querySelector('.view-inner') || panel;
  const host = inner.querySelector('.pf-saved-detail');
  if (!host) return;

  const render = refs.renderAnswer;
  if (typeof render !== 'function') {
    announce('The saved answer could not be opened.');
    return;
  }

  host.replaceChildren();
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'pf-saved-close';
  back.textContent = 'Close answer';
  back.addEventListener('click', () => {
    host.replaceChildren();
    host.hidden = true;
    delete host.dataset.openId;
    const trigger = inner.querySelector(`.pf-saved-item[data-answer-id="${cssEscape(id)}"] .pf-saved-open`);
    if (trigger) trigger.focus();
  });

  host.append(back, render(card));
  host.hidden = false;
  host.dataset.openId = id;
  // Move focus to the reopened guidance so a keyboard user arrives with it.
  const cardEl = host.querySelector('.answer-card') || back;
  cardEl.setAttribute('tabindex', '-1');
  cardEl.focus();
  announce(`${titleFor(card)} opened.`);
}

/** Remove one entry. The row disappears; storage is rewritten without it. */
function removeSavedAnswer(id) {
  const ids = readSaved(window.localStorage);
  const next = removeSaved(ids, id);
  if (!writeSaved(window.localStorage, next)) {
    announce('That saved answer could not be removed because this browser refused to store the change.');
    return;
  }
  const title = titleFor((typeof refs.getCard === 'function' ? refs.getCard(id) : null) ?? { id });
  render();
  syncSaveControls();
  // Focus lands on whatever is next in the list, so removing several in a row
  // does not throw the keyboard user back to the top of the page.
  const list = refs.panel && refs.panel.querySelector('.pf-saved-list');
  const firstControl = list && list.querySelector('.pf-saved-open, .pf-saved-remove');
  if (firstControl) firstControl.focus();
  else if (refs.panel) {
    const empty = refs.panel.querySelector('.pf-saved-empty');
    if (empty) empty.scrollIntoView({ block: 'nearest' });
  }
  announce(`${title} removed from saved answers.`);
}

/* --- the API the shared answer renderer in app.js uses -------------------- */

/**
 * Reopen one saved answer by id, for a caller that arrives from outside the
 * panel - the map's Back control restoring the guidance the passenger was
 * reading before they opened a place. Returns true when the answer opened.
 */
export function reopenSaved(id) {
  if (typeof id !== 'string' || !id) return false;
  const saved = readSaved(window.localStorage);
  if (!saved.includes(id)) return false;
  reopenSavedAnswer(id);
  return true;
}

/** Is this answer already saved? Drives the "Saved" label. */
export function isAnswerSaved(id) {
  return readSaved(window.localStorage).includes(id);
}

/**
 * Save or unsave one answer, returning the resulting state.
 *
 * @returns {{saved: boolean, changed: boolean, message: string}}
 */
export function toggleSavedAnswer(card) {
  const id = card && card.id;
  if (!id) return { saved: false, changed: false, message: 'That answer cannot be saved.' };

  if (!isSaveable(card)) {
    return {
      saved: false,
      changed: false,
      message: unsaveableReason(card) ?? 'That answer cannot be saved.',
    };
  }

  const ids = readSaved(window.localStorage);
  const already = ids.includes(id);
  const next = already ? removeSaved(ids, id) : addSaved(ids, id);

  if (!writeSaved(window.localStorage, next)) {
    return {
      saved: already,
      changed: false,
      message: 'This browser would not let that be saved, so nothing changed.',
    };
  }

  render();
  return {
    saved: !already,
    changed: true,
    message: already
      ? 'Removed from saved answers.'
      : 'Saved to your Profile, on this device.',
  };
}

/** Refresh every save control on screen after a change made elsewhere. */
function syncSaveControls() {
  const buttons = document.querySelectorAll('[data-save-answer]');
  for (const button of buttons) {
    const id = button.dataset.saveAnswer;
    const saved = readSaved(window.localStorage).includes(id);
    button.textContent = saved ? 'Saved' : 'Save answer';
    button.setAttribute('aria-pressed', String(saved));
    button.classList.toggle('is-saved', saved);
  }
}

/* ------------------------------------------------------------------- editing */

function startEditing() {
  state.editing = true;
  state.draft = { ...state.data };
  render();
  const first = refs.panel.querySelector('#profile-firstName');
  if (first) first.focus();
}

/** Copy the live field values into the draft before any re-render. */
function captureDraft() {
  if (!state.draft) return state.draft;
  const read = (id) => {
    const field = refs.panel && refs.panel.querySelector(id);
    return field ? field.value : undefined;
  };
  state.draft.firstName = read('#profile-firstName') ?? state.draft.firstName;
  state.draft.lastName = read('#profile-lastName') ?? state.draft.lastName;
  state.draft.email = read('#profile-email') ?? state.draft.email;
  return state.draft;
}

function cancelEditing() {
  // Cancel keeps the previous saved values, photo included.
  state.editing = false;
  state.draft = null;
  render();
  focusInProfile();
}

async function onPhotoChosen(event) {
  const input = event.currentTarget;
  const file = input.files && input.files[0];
  clearError();
  // Re-rendering rebuilds the form, so save what has been typed first or the
  // name would vanish when a photo is attached.
  captureDraft();
  try {
    const dataUrl = await preparePhoto(file);
    state.draft.photo = dataUrl;
    render();
    const remove = refs.panel.querySelector('#profile-photo-remove');
    if (remove) remove.hidden = false;
    focusInProfile();
  } catch (error) {
    if (input) input.value = '';
    showError(error instanceof ProfileError
      ? error.message
      : 'That photo could not be used. Try a different image.');
  }
}

function onRemovePhoto() {
  captureDraft();
  state.draft.photo = null;
  render();
  focusInProfile();
}

function onSave(event) {
  event.preventDefault();
  clearError();

  const form = event.currentTarget;
  const firstName = form.querySelector('#profile-firstName').value.trim();
  const lastName = form.querySelector('#profile-lastName').value.trim();
  const email = form.querySelector('#profile-email').value.trim();

  if (email && !isEmailish(email)) {
    showError('That email does not look right. Use the form name@example.com, or leave it empty.');
    form.querySelector('#profile-email').focus();
    return;
  }

  const next = {
    firstName: clamp(firstName, 60),
    lastName: clamp(lastName, 60),
    email: clamp(email, 120),
    photo: state.draft.photo,
    updatedAt: new Date().toISOString(),
  };

  if (!writeStored(next)) {
    showError('This browser would not let the details be saved, usually because storage is full or blocked. Nothing was changed.');
    return;
  }

  state.data = next;
  state.editing = false;
  state.draft = null;
  render();
  syncHeaderAvatar();
  focusInProfile();
  announce('Profile saved on this device.');
}

function clamp(value, max) {
  return value.length > max ? value.slice(0, max) : value;
}

function isEmailish(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

function showError(message) {
  const box = refs.panel.querySelector('#profile-error');
  if (!box) return;
  box.textContent = message;
  box.hidden = false;
}

function clearError() {
  const box = refs.panel.querySelector('#profile-error');
  if (!box) return;
  box.textContent = '';
  box.hidden = true;
}

function announce(message) {
  const live = document.getElementById('live-region');
  if (live) live.textContent = message;
}

function focusInProfile() {
  // Prefer the control the person was using; fall back to the panel.
  const target = refs.panel.querySelector('#profile-edit')
    || refs.panel.querySelector('#profile-add-name')
    || refs.panel.querySelector('#profile-save')
    || refs.panel;
  if (target && typeof target.focus === 'function') target.focus();
}

/* ------------------------------------------------------------ header avatar */

/** Reflect the saved photo/initials in the top-right control, keeping the
 *  accessible name exactly "Profile" (the shell's visually-hidden span). */
function syncHeaderAvatar() {
  const { button } = refs;
  if (!button) return;

  const existing = button.querySelector('.pf-header-avatar');
  if (existing) existing.remove();

  const glyph = button.querySelector('svg');
  const worthShowing = Boolean(state.data.photo || initialsOf(state.data));

  if (!worthShowing) {
    if (glyph) glyph.style.removeProperty('display');
    button.classList.remove('pf-has-avatar');
    return;
  }

  const avatar = buildAvatar(state.data, 'pf-header-avatar', 'pf-initials-header');
  button.insertBefore(avatar, button.firstChild);
  if (glyph) glyph.style.display = 'none';
  button.classList.add('pf-has-avatar');
}

/* --------------------------------------------------------------- open/close */

/** Which tabpanel is on screen right now, so Back returns there. */
function currentView() {
  for (const id of ['departures', 'services', 'help']) {
    const panel = document.getElementById(`view-${id}`);
    if (panel && !panel.hidden) return id;
  }
  return null;
}

export function openProfile(fromView) {
  const { panel, button } = refs;
  if (!panel) return;

  // Prefer an explicit view, then whatever is actually visible. Reading the
  // DOM matters because the shell's own button handler may open the panel
  // without telling this module which tab the person came from.
  const visible = currentView();
  if (typeof fromView === 'string' && fromView) state.previousView = fromView;
  else if (visible) state.previousView = visible;
  else if (!state.previousView) state.previousView = 'departures';

  state.editing = false;
  state.draft = null;
  render();

  // A <div> cannot take focus without a tabindex. The shell sets it, but do not
  // depend on another owner's markup for a behaviour this module promises.
  if (!panel.hasAttribute('tabindex')) panel.setAttribute('tabindex', '-1');
  panel.hidden = false;
  panel.dataset.open = 'true';
  if (button) button.setAttribute('aria-expanded', 'true');
  panel.focus();
}

/** Record the tab to return to without opening the panel. */
export function rememberView(fromView) {
  const view = typeof fromView === 'string' && fromView ? fromView : currentView();
  if (view) state.previousView = view;
  return state.previousView;
}

export function closeProfile({ restoreFocus = true } = {}) {
  const { panel, button } = refs;
  if (!panel || panel.hidden) return;

  panel.hidden = true;
  panel.dataset.open = 'false';
  if (button) button.setAttribute('aria-expanded', 'false');

  restorePreviousView(state.previousView);
  if (restoreFocus && button) button.focus();
}

/** Restore the tab we came from. The shell may override this via onClose. */
function restorePreviousView(viewId) {
  if (typeof refs.onClose === 'function') {
    refs.onClose(viewId, { restoreFocus: false });
    return;
  }
  const tabs = ['departures', 'services', 'help'];
  if (!tabs.includes(viewId)) return;
  for (const id of tabs) {
    const panel = document.getElementById(`view-${id}`);
    const tab = document.getElementById(`tab-${id}`);
    const selected = id === viewId;
    if (panel) panel.hidden = !selected;
    if (tab) {
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    }
  }
}

/* ------------------------------------------------------------------- wiring */

export function initProfile({ button, panel, back, previousView, onClose, getCard, renderAnswer } = {}) {
  refs = {
    button: button || document.getElementById('profile-button'),
    panel: panel || document.getElementById('profile-panel'),
    back: back || document.getElementById('profile-back'),
    onClose: onClose || null,
    // Supplied by app.js: the card lookup and the one shared answer renderer.
    // Injectable so this module never reaches into another owner's state.
    getCard: typeof getCard === 'function' ? getCard : null,
    renderAnswer: typeof renderAnswer === 'function' ? renderAnswer : null,
  };
  if (typeof previousView === 'string') state.previousView = previousView;

  if (!refs.panel) return state.data;

  injectStyles();
  state.data = readStored();
  render();
  syncHeaderAvatar();

  if (!state.wired) {
    state.wired = true;
    if (refs.back) {
      refs.back.addEventListener('click', () => {
        // Back closes and restores the view, returning focus to the button.
        closeProfile({ restoreFocus: true });
      });
    }
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      if (refs.panel.hidden) return;
      event.stopPropagation();
      closeProfile({ restoreFocus: true });
    });
  }

  return state.data;
}

/* -------------------------------------------------------------------- styles */

/** Scoped styles live here because src/styles.css belongs to Agent 2 this
 *  round. Everything is prefixed .pf- so it cannot collide with the shell. */
function injectStyles() {
  if (document.getElementById('profile-module-styles')) return;
  const style = document.createElement('style');
  style.id = 'profile-module-styles';
  style.textContent = `
.pf-title { margin-bottom: 10px; }
.pf-card {
  display: flex;
  gap: 28px;
  align-items: flex-start;
  margin: 0 0 18px;
  padding: 22px;
  background: var(--surface, #fff);
  border: 1px solid var(--line, #d3dce5);
  border-radius: var(--radius, 8px);
}
.pf-avatar-block { flex: 0 0 auto; }
.pf-avatar-large, .pf-avatar-preview {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 112px;
  height: 112px;
  border-radius: 50%;
  overflow: hidden;
  background: var(--page, #f3f6fa);
  border: 1px solid var(--line, #d3dce5);
  color: var(--teal, #006d68);
}
.pf-avatar-preview { width: 64px; height: 64px; }
.pf-avatar-img { width: 100%; height: 100%; object-fit: cover; display: block; }
.pf-initials-large { font-size: 38px; font-weight: 700; letter-spacing: 0.02em; }
.pf-initials-preview { font-size: 22px; font-weight: 700; }
.pf-glyph { width: 52px; height: 52px; }
.pf-avatar-preview .pf-glyph { width: 30px; height: 30px; }

.pf-details { flex: 1 1 auto; min-width: 0; }
.pf-name { margin: 0 0 4px; font-size: 26px; font-weight: 700; color: var(--navy, #10243a); }
.pf-email { margin: 0 0 12px; color: var(--ink-soft, #4a5b6d); font-size: 15px; overflow-wrap: anywhere; }
.pf-empty-title { margin: 0 0 4px; font-size: 24px; font-weight: 700; color: var(--navy, #10243a); }
.pf-empty-lede { margin: 0 0 14px; color: var(--ink-soft, #4a5b6d); font-size: 15px; }

.pf-primary, .pf-secondary {
  font: inherit;
  min-height: 44px;
  padding: 10px 18px;
  border-radius: var(--radius, 8px);
  cursor: pointer;
  font-weight: 600;
}
.pf-primary { color: #fff; background: var(--teal, #006d68); border: 2px solid var(--teal, #006d68); }
.pf-secondary { color: var(--ink, #15283b); background: var(--surface, #fff); border: 2px solid var(--ink-soft, #4a5b6d); }
.pf-primary:hover { background: #005a56; }
.pf-secondary:hover { border-color: var(--navy, #10243a); }
.pf-primary:focus-visible, .pf-secondary:focus-visible, .pf-input:focus-visible {
  outline: 3px solid var(--navy, #10243a);
  outline-offset: 2px;
}

.pf-form { display: block; }
.pf-row { display: flex; gap: 14px; flex-wrap: wrap; }
.pf-field { display: flex; flex-direction: column; gap: 6px; flex: 1 1 180px; min-width: 0; }
.pf-field-full { margin-top: 12px; flex-basis: 100%; }
.pf-field label { font-size: 14px; font-weight: 600; color: var(--ink, #15283b); }
.pf-input {
  font: inherit;
  font-size: 16px;
  padding: 10px 12px;
  min-height: 44px;
  min-width: 0;
  border: 2px solid var(--ink-soft, #4a5b6d);
  border-radius: var(--radius, 8px);
  background: var(--surface, #fff);
  color: var(--ink, #15283b);
}

.pf-photo-controls { display: flex; align-items: center; gap: 14px; margin: 16px 0 0; flex-wrap: wrap; }
.pf-photo-buttons { display: flex; gap: 10px; flex-wrap: wrap; }
.pf-file-label { display: inline-flex; align-items: center; }

.pf-error {
  margin: 14px 0 0;
  padding: 10px 12px;
  border-left: 5px solid var(--status-cancelled, #b3261e);
  background: #fdf3f2;
  color: #7d1a15;
  font-size: 15px;
}

.pf-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  /* Clearance below the buttons so the fixed chat launcher cannot sit on them
     when the page is scrolled to the end. Measured, not guessed. */
  padding-bottom: 72px;
  margin-top: 18px;
}

.pf-storage-note {
  margin: 0 0 12px;
  padding: 12px 14px;
  border-left: 5px solid var(--teal, #006d68);
  background: var(--page, #f3f6fa);
  font-size: 15px;
  color: var(--ink, #15283b);
}
.pf-scope-note { font-size: 14px; color: var(--ink-soft, #4a5b6d); }

/* Saved answers: a short list of titles that reopen the full guidance. */
.pf-saved {
  margin: 0 0 18px;
  padding: 18px;
  background: var(--surface, #fff);
  border: 1px solid var(--line, #d3dce5);
  border-radius: var(--radius, 8px);
}
.pf-saved-heading { margin: 0 0 10px; font-size: 18px; font-weight: 700; color: var(--navy, #10243a); }
.pf-saved-empty { margin: 0; font-size: 15px; color: var(--ink-soft, #4a5b6d); }
.pf-saved-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.pf-saved-item {
  display: flex;
  align-items: stretch;
  gap: 8px;
  flex-wrap: wrap;
  padding: 4px 0;
  border-top: 1px solid var(--line, #d3dce5);
}
.pf-saved-item:first-child { border-top: 0; }
.pf-saved-open, .pf-saved-remove, .pf-saved-close {
  font: inherit;
  cursor: pointer;
  border-radius: var(--radius, 8px);
  min-height: 44px;
}
.pf-saved-open {
  flex: 1 1 200px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 8px 14px;
  text-align: left;
  font-weight: 600;
  color: var(--navy, #10243a);
  background: var(--surface, #fff);
  border: 2px solid var(--line, #d3dce5);
}
.pf-saved-open:hover { border-color: var(--teal, #006d68); }
.pf-saved-status { font-size: 13px; font-weight: 400; color: var(--ink-soft, #4a5b6d); }
.pf-saved-remove, .pf-saved-close {
  flex: 0 0 auto;
  padding: 8px 16px;
  font-weight: 600;
  color: var(--ink, #15283b);
  background: var(--surface, #fff);
  border: 2px solid var(--ink-soft, #4a5b6d);
}
.pf-saved-remove:hover, .pf-saved-close:hover { border-color: var(--navy, #10243a); }
.pf-saved-open:focus-visible, .pf-saved-remove:focus-visible, .pf-saved-close:focus-visible {
  outline: 3px solid var(--navy, #10243a);
  outline-offset: 2px;
}
.pf-saved-detail { margin-top: 16px; }
.pf-saved-detail .pf-saved-close { margin-bottom: 12px; }
.pf-saved-detail .answer-card { margin: 0; }

/* Someone arriving at the airport wants the guidance, not a re-read of the
   list. When a saved answer is open, it is the only thing in this section that
   needs to be reachable. */
.pf-saved:has(.pf-saved-detail:not([hidden])) .pf-saved-list { display: none; }

/* The save control the shared renderer adds to every eligible answer. */
.pf-save-answer {
  font: inherit;
  min-height: 44px;
  margin-top: 14px;
  padding: 10px 18px;
  border-radius: var(--radius, 8px);
  cursor: pointer;
  font-weight: 600;
  color: var(--teal, #006d68);
  background: var(--surface, #fff);
  border: 2px solid var(--teal, #006d68);
}
.pf-save-answer:hover { background: #eef6f5; }
.pf-save-answer.is-saved {
  color: #fff;
  background: var(--teal, #006d68);
  border-color: var(--teal, #006d68);
}
.pf-save-answer.is-saved:hover { background: #005a56; }
.pf-save-answer:focus-visible { outline: 3px solid var(--navy, #10243a); outline-offset: 2px; }

.pf-header-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  overflow: hidden;
  background: var(--page, #f3f6fa);
}
.pf-header-avatar .pf-avatar-img { width: 100%; height: 100%; object-fit: cover; }
.pf-initials-header { font-size: 12px; font-weight: 700; color: var(--teal, #006d68); }

/* Desktop: photo beside the details. Phone: stack them. */
@media (max-width: 620px) {
  .pf-card { flex-direction: column; gap: 16px; padding: 18px; }
  .pf-avatar-block { align-self: center; }
  .pf-details { width: 100%; }
  .pf-row { flex-direction: column; }
  .pf-field { flex-basis: auto; }
  .pf-actions { padding-bottom: 96px; }
}

/* The page can be 9px wider than the viewport at 320px, so the fixed launcher
   is pinned to the layout edge and can clip the right of whatever shares its
   row. Keep the actions clear of that strip and never let the buttons reach
   the right edge. */
@media (max-width: 420px) {
  .pf-actions {
    padding-right: 104px;
    padding-bottom: 96px;
  }
  .pf-actions .pf-primary,
  .pf-actions .pf-secondary { flex: 0 0 auto; }
}

@media (prefers-reduced-motion: reduce) {
  .pf-card, .pf-avatar-large, .pf-header-avatar { transition: none; animation: none; }
}
`;
  document.head.append(style);
}

/* Exported for tests: the parsing rules, without touching the DOM. */
export const __internals = {
  STORAGE_KEY,
  SAVED_KEY,
  MAX_SOURCE_BYTES,
  MAX_STORED_BYTES,
  AVATAR_EDGE,
  ACCEPTED_TYPES,
  initialsOf,
  displayName,
  hasDetails,
  isEmailish,
  estimatedBytes,
  emptyProfile,
  clamp,
};
