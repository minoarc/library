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

// the days come from text.mjs: passed as date, or MinoarcText loaded first
const { formatDate } = await import('../src/core/text.mjs');
assert.throws(() => texts({ kind: 'song', one: 'song', many: 'songs', projects, counts: [] }), /pass date \(text\.mjs formatDate\), or load MinoarcText first/);
await assert.rejects(globalThis.MinoarcPicker.ask({ store: {}, kind: 'song', one: 'song', many: 'songs' }), /pass date/, 'ask checks before it reads the store');
globalThis.MinoarcText = { formatDate };
t = texts({ kind: 'song', one: 'song', many: 'songs', projects: [{ id: 'a', name: 'A', updated: Date.UTC(2026, 11, 17, 12) }], counts: [{ song: 2 }] });
assert.equal(t.items[0].meta, `2 songs · ${formatDate(Date.UTC(2026, 11, 17, 12))}`);
delete globalThis.MinoarcText;

console.log('ok picker: 7 cases, the days from text.mjs');
