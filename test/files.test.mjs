// SPDX-License-Identifier: GPL-3.0-only
// src/minoarc-files.js: save, open, download and drop, with stand-ins for the browser.
import assert from 'assert/strict';

// a stand-in document: links that record their click, and event listeners
const clicked = [], listeners = {};
globalThis.document = {
  body: { append: () => {} },
  createElement: () => ({ click() { clicked.push({ href: this.href, download: this.download }); }, remove() {} }),
  addEventListener: (t, f) => { (listeners[t] ||= []).push(f); },
  removeEventListener: (t, f) => { listeners[t] = listeners[t].filter((g) => g !== f); },
};
await import('../src/browser/minoarc-files.js');
const F = globalThis.MinoarcFiles;
const bytes = Uint8Array.of(1, 2, 3);
const err = (name) => Object.assign(new Error(name), { name });
const handle = (name, log) => ({ name, createWritable: async () => ({ write: async (b) => log.push([name, Array.from(b)]), close: async () => log.push([name, 'closed']) }) });

// no save dialog: a download
assert.deepEqual(await F.save(bytes, { name: 'a.rsng' }), { handle: null, fileName: 'a.rsng', downloaded: true });
assert.equal(clicked.at(-1).download, 'a.rsng');
assert.match(clicked.at(-1).href, /^blob:/);
console.log('ok without a save dialog, a download');

// over a handle, then through the dialog
{
  const log = [], h = handle('old.rsng', log);
  assert.deepEqual(await F.save(bytes, { name: 'x.rsng', handle: h }), { handle: h, fileName: 'old.rsng', downloaded: false });
  assert.deepEqual(log, [['old.rsng', [1, 2, 3]], ['old.rsng', 'closed']]);
  let asked = null;
  globalThis.showSaveFilePicker = async (o) => { asked = o; return handle('new.rsng', log); };
  const r = await F.save(bytes, { name: 'x.rsng', description: 'Minoarc song' });
  assert.equal(r.fileName, 'new.rsng');
  assert.deepEqual(asked, { suggestedName: 'x.rsng', types: [{ description: 'Minoarc song', accept: { 'application/octet-stream': ['.rsng'] } }] });
  await F.save(bytes, { name: 'p.rprj', accept: { 'application/zip': ['.rprj'] } });
  assert.deepEqual(asked.types[0].accept, { 'application/zip': ['.rprj'] });
  console.log('ok over a handle, else through the save dialog, which names the type');
}

// cancelled, blocked, broken
{
  const n = clicked.length;
  globalThis.showSaveFilePicker = async () => { throw err('AbortError'); };
  assert.equal(await F.save(bytes, { name: 'a.rsng' }), null);
  assert.equal(clicked.length, n, 'a cancel downloads nothing');
  for (const name of ['SecurityError', 'NotAllowedError']) {
    globalThis.showSaveFilePicker = async () => { throw err(name); };
    assert.equal((await F.save(bytes, { name: 'b.rgfx' })).downloaded, true, `${name}: a download instead`);
  }
  globalThis.showSaveFilePicker = async () => { throw err('NotReadableError'); };
  await assert.rejects(F.save(bytes, { name: 'c.rgfx' }), /NotReadableError/);
  delete globalThis.showSaveFilePicker;
  console.log('ok a cancel is null; a dialog this page may not use downloads; other errors throw');
}

// open
{
  let fell = 0;
  assert.equal(await F.open({ fallback: () => fell++ }), null);
  assert.equal(fell, 1, 'no dialog: the page input');
  const file = { name: 'a.png' };
  let asked = null;
  globalThis.showOpenFilePicker = async (o) => { asked = o; return [{ getFile: async () => file }]; };
  const r = await F.open({ description: 'PNG', accept: { 'image/png': ['.png'] }, fallback: () => fell++ });
  assert.equal(r.file, file);
  assert.deepEqual(asked, { types: [{ description: 'PNG', accept: { 'image/png': ['.png'] } }] });
  globalThis.showOpenFilePicker = async () => { throw err('AbortError'); };
  assert.equal(await F.open({ fallback: () => fell++ }), null);
  assert.equal(fell, 1, 'a cancel does not open the input');
  globalThis.showOpenFilePicker = async () => { throw err('SecurityError'); };
  assert.equal(await F.open({ fallback: () => fell++ }), null);
  assert.equal(fell, 2, 'a blocked dialog opens the input');
  delete globalThis.showOpenFilePicker;
  console.log('ok open: the dialog, a cancel, else the page\'s own file input');
}

// drop
{
  const got = [], shown = [];
  const stop = F.onDrop((files) => got.push(files.map((f) => f.name)), { onEnter: () => shown.push('on'), onLeave: () => shown.push('off') });
  const fire = (type, dt) => { const e = { type, dataTransfer: dt, prevented: false, preventDefault() { this.prevented = true; } }; for (const f of listeners[type] || []) f(e); return e; };
  const filesDt = { types: ['Files'], files: [{ name: 'a.rsng' }, { name: 'b.rgfx' }] }, textDt = { types: ['text/plain'], files: [] };
  fire('dragenter', filesDt); fire('dragenter', filesDt); fire('dragleave', filesDt);
  assert.deepEqual(shown, ['on'], 'entering a child keeps the hint');
  assert.equal(fire('dragover', filesDt).prevented, true);
  assert.equal(fire('dragover', textDt).prevented, false, 'text can still be dropped in a field');
  assert.equal(fire('drop', filesDt).prevented, true);
  assert.deepEqual(got, [['a.rsng', 'b.rgfx']]);
  assert.deepEqual(shown, ['on', 'off']);
  assert.equal(fire('drop', textDt).prevented, false);
  assert.equal(got.length, 1);
  stop();
  fire('drop', filesDt);
  assert.equal(got.length, 1, 'stopped');
  console.log('ok drop: only files, a drop hint, and a way to stop');
}
