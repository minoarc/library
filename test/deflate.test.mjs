// SPDX-License-Identifier: GPL-3.0-only
// src/deflate.mjs: checked against Node's own zlib.
import assert from 'assert/strict';
import zlib from 'zlib';
import { adler32, inflate, inflateRaw, zlibInflate, gunzip, isGzip, deflate, zlibDeflate } from '../src/core/deflate.mjs';

const same = (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;
let seed = 1;
const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) >>> 24;
const noisy = new Uint8Array(300000);
for (let i = 0; i < noisy.length; i++) noisy[i] = i > 1000 && rnd() < 200 ? noisy[i - 1 - (rnd() % 900)] : rnd();
const text = new TextEncoder().encode('Wikipedia'.repeat(1000));

assert.equal(adler32(new TextEncoder().encode('Wikipedia')), 0x11E60398);
console.log('ok adler32 matches the standard check value');

for (const [name, data] of [['nothing', new Uint8Array(0)], ['text', text], ['300 KB with long matches', noisy]]) {
  const z = zlibDeflate(data);
  assert.ok(same(zlib.inflateSync(z), data), `${name}: Node reads our zlib data`);
  assert.ok(same(zlibInflate(z), data), `${name}: we read our zlib data`);
  assert.ok(same(inflate(deflate(data)), data), `${name}: raw round trip`);
}
console.log('ok deflate is read back by Node and by inflate: nothing, text, 300 KB');

const stored = zlib.deflateSync(noisy.subarray(0, 70000), { level: 0 }), dyn = zlib.deflateSync(noisy, { level: 9 });
assert.ok(same(zlibInflate(stored), noisy.subarray(0, 70000)) && same(zlibInflate(dyn), noisy));
assert.ok(same(inflateRaw(zlib.deflateRawSync(text)), text) && inflateRaw === inflate);
console.log('ok Node\'s stored and dynamic-Huffman blocks inflate');

const gz = zlib.gzipSync(noisy);
assert.ok(isGzip(gz) && !isGzip(text) && same(gunzip(gz), noisy));
console.log('ok gzip is recognised and unzipped');

assert.throws(() => zlibInflate(text), /not zlib data/);
assert.throws(() => zlibInflate(zlibDeflate(text).subarray(0, 20)), /cut off/);
assert.throws(() => gunzip(text), /not a gzip file/);
console.log('ok not zlib, cut off and not gzip are refused');
