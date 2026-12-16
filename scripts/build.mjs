#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-only
// Build the library site for https://minoarc.com/library/:
//
//     node scripts/build.mjs [out dir]        (npm run build)
//
// Every src/*.js, src/*.mjs and src/*.css is copied to the out dir unchanged, byte for byte, so a
// Minoarc page can load https://minoarc.com/library/<file>.js or copy it.
// docs/*.md are copied as they are, and page/index.html gets the list of
// files with their size and SHA-256, so a copy in another repository can be
// checked against the published one.

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));   // scripts/ is one below the root
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// The opening comment of a script or style sheet (// lines, or /* */ blocks),
// after the licence line, up to its first full stop.
function firstSentence(text) {
  const lines = [];
  if (text.startsWith('/*')) {
    for (const m of text.matchAll(/\/\*([\s\S]*?)\*\//g)) {
      if (m.index !== 0 && text.slice(0, m.index).trim().replace(/\/\*[\s\S]*?\*\//g, '').trim()) break;
      if (!m[1].includes('SPDX-License-Identifier')) lines.push(...m[1].split('\n').map((l) => l.trim()).filter(Boolean));
      if (lines.length) break;
    }
  } else {
    for (const l of text.split('\n')) {
      if (!l.startsWith('//')) break;
      if (!l.includes('SPDX-License-Identifier')) lines.push(l.replace(/^\/\/ ?/, ''));
    }
  }
  const all = lines.join(' ');
  const m = all.match(/^.*?\.(?=\s|$)/);
  return m ? m[0] : all;
}

// The files the library publishes: [{ name, dir, bytes, sha256, summary }], sorted by name.
export function files() {
  const list = [];
  for (const dir of ['src', 'docs']) {
    const exts = dir === 'src' ? ['.js', '.mjs', '.css'] : ['.md'];
    for (const name of fs.readdirSync(path.join(ROOT, dir)).filter((n) => exts.some((e) => n.endsWith(e))).sort()) {
      const bytes = fs.readFileSync(path.join(ROOT, dir, name));
      const text = bytes.toString('utf8');
      // The summary: a script's or style sheet's first sentence in its opening comment, a document's first heading.
      const summary = dir === 'src' ? firstSentence(text) : (text.match(/^# (.+)$/m) || [, ''])[1];
      list.push({ name, dir, bytes, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), summary });
    }
  }
  return list;
}

export function build(out) {
  const list = files();
  const rows = list.map((f) => `      <tr><td><a href="${esc(f.name)}">${esc(f.name)}</a></td><td>${esc(f.summary)}</td>` +
    `<td class="num">${f.bytes.length}</td><td><code>${f.sha256}</code></td></tr>`).join('\n');
  let html = fs.readFileSync(path.join(ROOT, 'page', 'index.html'), 'utf8');
  if (html.split('<!--FILES-->').length !== 2) throw new Error('page/index.html must hold <!--FILES--> once');
  html = html.replace('<!--FILES-->', () => rows);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  for (const f of list) fs.writeFileSync(path.join(out, f.name), f.bytes);
  fs.writeFileSync(path.join(out, 'index.html'), html);
  fs.writeFileSync(path.join(out, 'files.json'), JSON.stringify(list.map(({ name, bytes, sha256 }) => ({ name, size: bytes.length, sha256 })), null, 2) + '\n');
  return list;
}

const direct = (() => { try { return fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url); } catch { return false; } })();
if (direct) {
  try {
    const out = path.resolve(process.argv[2] || path.join(ROOT, 'dist'));
    const list = build(out);
    console.log(`${out}: index.html, files.json and ${list.length} files`);
  } catch (e) { console.error('scripts/build.mjs: ' + e.message); process.exit(1); }
}
