// SPDX-License-Identifier: GPL-3.0-only
// src/png.mjs: every kind of PNG read back pixel for pixel (made here with
// Node's zlib), and PNGs written and read back.
import zlib from 'zlib';
import { crc32 } from '../src/core/chunks.mjs';
import { decodePng, encodePng, isPng, PNG_SIGNATURE } from '../src/core/png.mjs';

const S = { crc32, decodePng, encodePng };
let checks = 0, failed = 0;
const check = (ok, what) => { checks++; if (ok) console.log('ok ' + what); else { failed++; console.log('FAIL ' + what); } };
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const throwsCode = (f, code, re) => {
  try { f(); return false; } catch (e) { return (!code || e.code === code) && (!re || re.test(e.message)); }
};

// PNG pictures made here with Node's zlib
// samples(x, y) gives the raw channel values at the picture's bit depth.
function makePng({ w, h, type, depth, plte, trns, interlace = false, samples, extra = [] }) {
  const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[type], bpp = Math.max(1, (ch * depth) >> 3);
  const passes = interlace ? [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]] : [[0, 0, 1, 1]];
  const raw = [];
  let rowNo = 0;
  for (const [x0, y0, dx, dy] of passes) {
    const pw = Math.ceil((w - x0) / dx), ph = Math.ceil((h - y0) / dy);
    if (pw <= 0 || ph <= 0) continue;
    const stride = Math.ceil(pw * ch * depth / 8);
    let prev = new Uint8Array(stride);
    for (let y = 0; y < ph; y++) {
      const row = new Uint8Array(stride);
      let bit = 0;
      for (let x = 0; x < pw; x++) {
        for (const s of samples(x0 + x * dx, y0 + y * dy)) {
          if (depth === 16) { row[bit >> 3] = s >> 8; row[(bit >> 3) + 1] = s & 255; }
          else if (depth === 8) row[bit >> 3] = s;
          else row[bit >> 3] |= s << (8 - depth - (bit & 7));
          bit += depth;
        }
      }
      const f = rowNo++ % 5, out = new Uint8Array(stride + 1);
      out[0] = f;
      for (let i = 0; i < stride; i++) {
        const a = i >= bpp ? row[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        const pred = f === 0 ? 0 : f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        out[i + 1] = (row[i] - pred) & 255;
      }
      raw.push(out);
      prev = row;
    }
  }
  const chunk = (t, d) => {
    const b = Buffer.alloc(12 + d.length);
    b.writeUInt32BE(d.length, 0); b.write(t, 4, 'latin1'); Buffer.from(d).copy(b, 8);
    b.writeUInt32BE(S.crc32(b.subarray(4, 8 + d.length)), 8 + d.length);
    return b;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = depth; ihdr[9] = type; ihdr[12] = interlace ? 1 : 0;
  const z = zlib.deflateSync(Buffer.concat(raw.map((r) => Buffer.from(r))));
  const idat = [z.subarray(0, z.length >> 1), z.subarray(z.length >> 1)];     // two IDAT chunks
  return new Uint8Array(Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr),
    ...extra.map(([t, d]) => chunk(t, d)),
    ...(plte ? [chunk('PLTE', plte)] : []), ...(trns ? [chunk('tRNS', trns)] : []),
    ...idat.map((d) => chunk('IDAT', d)), chunk('IEND', Buffer.alloc(0))]));
}
{
  const w = 13, h = 11;
  for (const interlace of [false, true]) {
    const il = interlace ? ', interlaced' : '';
    for (const depth of [1, 2, 4, 8, 16]) {
      const max = (1 << depth) - 1, v = (x, y) => (x * 7 + y * 3) % (max + 1);
      const keyed = depth === 8 ? 5 : -1;
      const png = makePng({ w, h, type: 0, depth, interlace, samples: (x, y) => [v(x, y)], trns: depth === 8 ? Uint8Array.of(0, keyed) : null });
      const pic = S.decodePng(png);
      const want = (x, y) => { const s = v(x, y); if (s === keyed) return 0; const g = depth === 16 ? s >> 8 : Math.round(s * 255 / max); return (0xFF000000 | g << 16 | g << 8 | g) >>> 0; };
      check(pic.width === w && pic.height === h && pic.argb.every((c, i) => c === want(i % w, Math.floor(i / w))), `PNG grey ${depth}-bit${il}`);
    }
    for (const depth of [8, 16]) {
      const rgb = (x, y) => [(x * 40 + y) * (depth === 16 ? 257 : 1) & (depth === 16 ? 0xFFFF : 255), (y * 23) % 256 * (depth === 16 ? 257 : 1), ((x ^ y) * 17) % 256 * (depth === 16 ? 257 : 1)];
      const key = rgb(2, 3);
      const trns = Uint8Array.from(key.flatMap((s) => [s >> 8, s & 255]));
      const pic = S.decodePng(makePng({ w, h, type: 2, depth, interlace, samples: rgb, trns }));
      const want = (x, y) => { const s = rgb(x, y); if (s.every((c, i) => c === key[i])) return 0; const e = depth === 16 ? s.map((c) => c >> 8) : s; return (0xFF000000 | e[0] << 16 | e[1] << 8 | e[2]) >>> 0; };
      check(pic.argb.every((c, i) => c === want(i % w, Math.floor(i / w))) && pic.argb[3 * w + 2] === 0, `PNG RGB ${depth}-bit with a tRNS colour key${il}`);
      const ga = (x, y) => [(x * 19 + y * 5) % 256 * (depth === 16 ? 257 : 1), (x * 31) % 256 * (depth === 16 ? 257 : 1)];
      const gpic = S.decodePng(makePng({ w, h, type: 4, depth, interlace, samples: ga }));
      check(gpic.argb.every((c, i) => { const [g, a] = ga(i % w, Math.floor(i / w)).map((s) => (depth === 16 ? s >> 8 : s)); return c === (a << 24 | g << 16 | g << 8 | g) >>> 0; }), `PNG grey + alpha ${depth}-bit${il}`);
      const rgba = (x, y) => [x * 17 % 256, y * 21 % 256, (x + y) * 9 % 256, (x * y * 13) % 256].map((s) => s * (depth === 16 ? 257 : 1));
      const apic = S.decodePng(makePng({ w, h, type: 6, depth, interlace, samples: rgba }));
      check(apic.argb.every((c, i) => { const [r, g, b, a] = rgba(i % w, Math.floor(i / w)).map((s) => (depth === 16 ? s >> 8 : s)); return c === (a << 24 | r << 16 | g << 8 | b) >>> 0; }), `PNG RGBA ${depth}-bit${il}`);
    }
    for (const depth of [1, 2, 4, 8]) {
      const n = Math.min(1 << depth, 200), plte = Uint8Array.from({ length: n * 3 }, (_, i) => (i * 53 + 7) & 255);
      const trns = Uint8Array.from({ length: Math.min(n, 3) }, (_, i) => [0, 128, 255][i]);
      const v = (x, y) => (x + y * 2) % n;
      const pic = S.decodePng(makePng({ w, h, type: 3, depth, interlace, plte, trns, samples: (x, y) => [v(x, y)] }));
      const want = (k) => ((k < trns.length ? trns[k] : 255) << 24 | plte[3 * k] << 16 | plte[3 * k + 1] << 8 | plte[3 * k + 2]) >>> 0;
      check(pic.indices.every((k, i) => k === v(i % w, Math.floor(i / w))) && pic.argb.every((c, i) => c === want(pic.indices[i])) && pic.palette.length === n,
        `PNG palette ${depth}-bit with tRNS${il}`);
    }
  }
  const tiny = makePng({ w: 1, h: 1, type: 6, depth: 8, samples: () => [1, 2, 3, 4], interlace: true });
  check(S.decodePng(tiny).argb[0] === 0x04010203, 'a 1 x 1 interlaced PNG (empty passes)');
  const anc = makePng({ w: 2, h: 2, type: 2, depth: 8, samples: () => [9, 9, 9], extra: [['tEXt', Buffer.from('Comment\0hi')], ['gAMA', Buffer.from([0, 0, 177, 143])]] });
  check(S.decodePng(anc).argb[3] === 0xFF090909, 'ancillary PNG chunks skipped');
  const bad = makePng({ w: 4, h: 4, type: 2, depth: 8, samples: () => [1, 2, 3] });
  bad[40] ^= 0x40;
  check(throwsCode(() => S.decodePng(bad), null, /CRC|damaged|cut/), 'a damaged PNG refused');
  check(throwsCode(() => S.decodePng(Uint8Array.of(1, 2, 3)), null, /not a PNG/), 'not a PNG');
  check(throwsCode(() => S.decodePng(makePng({ w: 4, h: 4, type: 2, depth: 8, samples: () => [1, 2, 3], extra: [['ABCD', Buffer.from([1])]] })), null, /chunk/), 'a critical unknown PNG chunk refused');
}

// PNG written and read back
{
  const w = 70, h = 45, argb = Uint32Array.from({ length: w * h }, (_, i) => {
    const x = i % w, y = (i / w) | 0;
    return ((x < 10 ? 0 : x < 20 ? 0x80 : 0xFF) << 24 | (x * 3) << 16 | (y * 5) << 8 | ((x * y) & 255)) >>> 0;
  });
  const png = S.encodePng({ width: w, height: h, argb }), pic = S.decodePng(png);
  check(pic.width === w && pic.height === h && same(pic.argb, argb), 'RGBA PNG written and read back');
  const pal = Uint32Array.from({ length: 20 }, (_, i) => ((i === 0 ? 0 : i === 3 ? 0x80 : 0xFF) << 24 | i * 0x0A0B0C) >>> 0);
  const idx = Uint8Array.from({ length: w * h }, (_, i) => (i * 7 + (i / w | 0)) % 20);
  const ppng = S.encodePng({ width: w, height: h, indices: idx, palette: pal }), ppic = S.decodePng(ppng);
  check(ppic.colourType === 3 && same(ppic.indices, idx) && same(ppic.palette, pal) && ppic.argb[0] === 0, 'palette PNG written and read back, tRNS kept');
  // Node's zlib reads its data
  const pngChunks = [];
  for (let at = 8; at < ppng.length;) {
    const len = new DataView(ppng.buffer).getUint32(at, false);
    pngChunks.push([String.fromCharCode(...ppng.subarray(at + 4, at + 8)), ppng.subarray(at + 8, at + 8 + len)]);
    at += 12 + len;
  }
  check(pngChunks.map((c) => c[0]).join(' ') === 'IHDR PLTE tRNS IDAT IEND' && pngChunks[2][1].length === 4 &&
    zlib.inflateSync(pngChunks[3][1]).length === h * (w + 1), 'the PNG\'s chunks, its deflate data read by Node\'s zlib');
  check(isPng(png) && !isPng(png.subarray(1)) && same(png.subarray(0, 8), PNG_SIGNATURE), 'isPng and the signature');
  check(throwsCode(() => encodePng({ width: 0, height: 4, argb: new Uint32Array(0) }), null, /width and a height/), 'a PNG without a size refused');
}

console.log(`${checks - failed}/${checks} PNG checks passed`);
if (failed) process.exit(1);
