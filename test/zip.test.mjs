// SPDX-License-Identifier: GPL-3.0-only
// src/zip.js: archives written by zip() read back the same, and damage is caught.
import assert from 'assert/strict';
import '../src/browser/zip.js';

const Z = globalThis.MinoarcZip;
const enc = new TextEncoder();
let n = 0;
async function test(name, f) { await f(); n++; console.log('ok ' + name); }

await test('crc32 matches the standard check value', () => {
  assert.equal(Z.crc32(enc.encode('123456789')), 0xcbf43926);
});

await test('round trip: stored, deflated, empty and UTF-8 names', async () => {
  const entries = [
    { name: 'minoarc-project.json', bytes: enc.encode(JSON.stringify({ files: ['a'.repeat(500)] })) },
    { name: 'random.bin', bytes: crypto.getRandomValues(new Uint8Array(1000)) },
    { name: 'empty.rsng', bytes: new Uint8Array(0) },
    { name: 'sanger/blåbær.rgfx', bytes: enc.encode('æøå'.repeat(50)) }];
  const z = await Z.zip(entries);
  assert.ok(Z.isZip(z));
  const back = await Z.unzip(z);
  assert.deepEqual(back.map((e) => e.name), entries.map((e) => e.name));
  back.forEach((e, i) => assert.deepEqual(e.bytes, entries[i].bytes));
});

await test('repetitive data is deflated, random data stored', async () => {
  const z = await Z.zip([{ name: 'a', bytes: new Uint8Array(10000) }]);
  assert.ok(z.length < 1000);
  const r = crypto.getRandomValues(new Uint8Array(1000));
  assert.ok((await Z.zip([{ name: 'r', bytes: r }])).length >= 1000);
});

await test('empty or repeated names are refused', async () => {
  await assert.rejects(Z.zip([{ name: '', bytes: new Uint8Array(1) }]));
  await assert.rejects(Z.zip([{ name: 'x', bytes: new Uint8Array(1) }, { name: 'x', bytes: new Uint8Array(1) }]));
});

await test('a changed byte fails the check', async () => {
  const z = await Z.zip([{ name: 'a.txt', bytes: crypto.getRandomValues(new Uint8Array(64)) }]);
  z[30 + 5 + 10] ^= 0xff;                     // inside the stored body
  await assert.rejects(Z.unzip(z), /damaged/);
});

await test('not a zip', async () => {
  assert.equal(Z.isZip(enc.encode('hello')), false);
  await assert.rejects(Z.unzip(enc.encode('hello world, not a zip at all')), /not a zip/);
});

console.log(`${n} tests passed`);
