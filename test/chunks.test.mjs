// SPDX-License-Identifier: GPL-3.0-only
// src/chunks.mjs: CRC-32, the chunk container and the text helpers.
import assert from 'assert/strict';
import { crc32, readChunks, writeChunks, FormatError, textBytes, bytesText, concatBytes } from '../src/core/chunks.mjs';

const te = new TextEncoder();
assert.equal(crc32(te.encode('123456789')), 0xCBF43926);
assert.equal(crc32(te.encode('6789'), crc32(te.encode('12345'))), 0xCBF43926, 'crc continues an earlier one');
console.log('ok crc32 matches the standard check value, also in two parts');

const chunks = [{ tag: 'NAME', data: te.encode('Hi') }, { tag: 'DATA', data: Uint8Array.from([1, 2, 3, 4, 5]) }, { tag: 'NONE', data: new Uint8Array(0) }];
const file = writeChunks('RGFX', chunks);
assert.equal(file.length % 4, 0);
assert.deepEqual(readChunks(file, 'RGFX'), chunks);
assert.deepEqual(readChunks(file.buffer, 'RGFX'), chunks, 'an ArrayBuffer reads the same');
console.log('ok round trip, padding and an empty chunk');

const fails = (b, re, code) => assert.throws(() => readChunks(b, 'RGFX'), (e) => e instanceof FormatError && re.test(e.message) && (!code || e.code === code));
fails(file.slice(0, 10), /not a RGFX file/, 'type');
fails(writeChunks('RSNG', chunks), /not a RGFX file/, 'type');
const v2 = file.slice(); v2[4] = 2; fails(v2, /unknown container version/, 'unsupported');
const bad = file.slice(); bad[16 + 8] ^= 1; fails(bad, /NAME chunk is damaged \(CRC\)/, 'damaged');
fails(file.slice(0, file.length - 12), /cut off/);
assert.throws(() => writeChunks('RGFX', [{ tag: 'ab', data: new Uint8Array(0) }]), /bad chunk tag/);
console.log('ok wrong type, unknown version, damage, a cut-off file and a bad tag are refused');

assert.equal(bytesText(textBytes('blåbær', 4)), 'blå');
assert.equal(textBytes('', 4).length, 0);
assert.deepEqual(concatBytes([Uint8Array.of(1), Uint8Array.of(2, 3)]), Uint8Array.of(1, 2, 3));
console.log('ok text is cut at a whole character; bytes join');
