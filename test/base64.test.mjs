// SPDX-License-Identifier: GPL-3.0-only
// src/base64.mjs: checked against Node's own base64.
import assert from 'assert/strict';
import { base64ToBytes, bytesToBase64 } from '../src/core/base64.mjs';

let seed = 7;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed & 255; };
for (const n of [0, 1, 2, 3, 4, 5, 100, 65537]) {
  const bytes = Uint8Array.from({ length: n }, rnd), b64 = Buffer.from(bytes).toString('base64');
  assert.equal(bytesToBase64(bytes), b64, `${n} bytes written as Node writes them`);
  assert.deepEqual(base64ToBytes(b64), bytes, `${n} bytes read back`);
  assert.deepEqual(base64ToBytes(b64.replace(/=+$/, '')), bytes, `${n} bytes without padding`);
}
assert.equal(bytesToBase64([255, 0, 1]), '/wAB', 'a plain list of bytes');
console.log('ok written and read as Node does: 0 to 65537 bytes, with and without padding');

assert.deepEqual(base64ToBytes('data:image/png;base64,iVBORw0K'), Uint8Array.of(137, 80, 78, 71, 13, 10));
assert.deepEqual(base64ToBytes(' QUJD\nREVG '), new TextEncoder().encode('ABCDEF'));
console.log('ok a data URL, and white space');

assert.throws(() => base64ToBytes('!!'), /^Error: the data is not valid base64\.$/);
assert.throws(() => base64ToBytes('QUJDR'), /not valid base64/, 'one character over');
assert.throws(() => base64ToBytes('data:text/plain,hi', 'image'), /^Error: image is a data URL without ";base64,"/);
assert.throws(() => base64ToBytes(42, 'png'), /^Error: png must be a base64 string or a data URL\.$/);
console.log('ok not base64, a cut piece, a data URL without base64 and a non-string are refused, named');
