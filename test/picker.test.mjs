// SPDX-License-Identifier: GPL-3.0-only
// src/minoarc-picker.js: what the project picker says, without a page.
import assert from 'assert/strict';
import '../src/browser/minoarc-picker.js';

const { texts } = globalThis.MinoarcPicker;
const date = (t) => `day ${t}`;
const song = { kind: 'song', one: 'song', many: 'songs', date };

let t = texts({ ...song, projects: [], counts: [], unknown: null });
assert.equal(t.title, 'New project');
assert.match(t.what, /^A project keeps your songs in this browser/);
assert.deepEqual(t.items, []);

t = texts({ ...song, projects: [], counts: [], unknown: 'k3x9q2fa' });
assert.match(t.what, /^There is no project k3x9q2fa in this browser\. A project keeps/);

const projects = [{ id: 'aaaaaaaa', name: 'Beta', updated: 2 }, { id: 'bbbbbbbb', name: 'Alpha', updated: 1 }];
t = texts({ ...song, projects, counts: [{ song: 1, graphics: 3 }, {}], unknown: null });
assert.equal(t.title, 'Projects');
assert.equal(t.what, 'Pick a project kept in this browser to work on its songs.');
assert.deepEqual(t.items, [
  { id: 'aaaaaaaa', name: 'Beta', meta: '1 song · day 2', title: 'Open Beta' },
  { id: 'bbbbbbbb', name: 'Alpha', meta: '0 songs · day 1', title: 'Open Alpha' },
]);

t = texts({ kind: 'graphics', one: 'graphics file', many: 'graphics files', date, projects, counts: [{ song: 1, graphics: 3 }, { graphics: 1 }] });
assert.deepEqual(t.items.map((i) => i.meta), ['3 graphics files · day 2', '1 graphics file · day 1']);
assert.equal(t.what, 'Pick a project kept in this browser to work on its graphics files.');

console.log('ok picker: 5 cases');
