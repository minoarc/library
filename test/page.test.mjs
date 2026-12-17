// SPDX-License-Identifier: GPL-3.0-only
// src/browser/minoarc-page.js: the help dialog and "changed in another tab", with a stand-in document.
import assert from 'assert/strict';

const els = {};
const el = (id) => (els[id] = { id, innerHTML: '', open: false, onclick: null, oncancel: null, showModal() { this.open = true; }, close() { this.open = false; } });
['help', 'h-tabs', 'h-body', 'h-x', 'h-close', 'elsewhere', 'ew-load', 'ew-keep'].forEach(el);
globalThis.document = { getElementById: (id) => els[id] || null };
await import('../src/browser/minoarc-page.js');
const P = globalThis.MinoarcPage;
const click = (id, target) => els[id].onclick({ target: { closest: () => target } });

let shown = 0;
const help = P.helpDialog({ tabs: { Drawing: () => `<p>draw ${++shown}</p>`, 'A & B': () => '<p>ab</p>' }, first: 'Drawing' });
help.open();
assert.ok(els.help.open);
assert.equal(els['h-body'].innerHTML, '<p>draw 1</p>');
assert.equal(els['h-tabs'].innerHTML, '<button type="button" data-t="Drawing" class="sel">Drawing</button><button type="button" data-t="A &#38; B" class="">A &#38; B</button>');
click('h-tabs', { dataset: { t: 'A & B' } });
assert.equal(help.tab, 'A & B');
assert.equal(els['h-body'].innerHTML, '<p>ab</p>');
click('h-tabs', null);
assert.equal(help.tab, 'A & B', 'a click between the tab buttons changes nothing');
click('h-x');
assert.ok(!els.help.open, 'the × closes it');
help.open('Drawing');
assert.equal(els['h-body'].innerHTML, '<p>draw 2</p>', 'a tab is built each time it is shown');
click('h-close');
assert.ok(!els.help.open, 'Close closes it');
help.open();
assert.equal(help.tab, 'Drawing', 'opened again on the tab last shown');
assert.throws(() => P.helpDialog({ tabs: { a: () => '' }, tabsEl: 'none' }), /this page has no #none/);
console.log('ok help dialog: tabs, the tab last shown, built each time, both close buttons, names escaped');

const log = [];
const ask = P.elsewhereDialog({ onLoad: () => log.push(['load', els.elsewhere.open]), onKeep: () => log.push(['keep', els.elsewhere.open]) });
ask.show();
assert.ok(ask.open);
let prevented = false;
els.elsewhere.oncancel({ preventDefault: () => { prevented = true; } });
assert.ok(prevented, 'Escape does not close it');
click('ew-load');
ask.show(); click('ew-keep');
assert.deepEqual(log, [['load', false], ['keep', false]], 'closed before the choice runs');
assert.match(P.NEWER_STORE, /reload this page/);
console.log('ok elsewhere dialog: Escape held, closed before load or keep runs');
