// SPDX-License-Identifier: GPL-3.0-only
// scripts/build.mjs: every src/ file is published unchanged, with its checksum listed.
import assert from 'assert/strict';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { build } from '../scripts/build.mjs';

const out = fs.mkdtempSync(path.join(os.tmpdir(), 'minoarc-library-'));
try {
  const list = build(out);
  const src = fs.readdirSync(new URL('../src/', import.meta.url)).filter((n) => n.endsWith('.js') || n.endsWith('.mjs') || n.endsWith('.css'));
  for (const name of src) {
    const a = fs.readFileSync(new URL('../src/' + name, import.meta.url)), b = fs.readFileSync(path.join(out, name));
    assert.ok(a.equals(b), `${name} is not copied byte for byte`);
  }
  const listed = JSON.parse(fs.readFileSync(path.join(out, 'files.json'), 'utf8'));
  for (const f of listed)
    assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(out, f.name))).digest('hex'), f.sha256);
  const html = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
  for (const f of list) assert.ok(html.includes(f.sha256), `index.html does not list ${f.name}`);
  console.log(`ok build: ${list.length} files published unchanged`);
} finally { fs.rmSync(out, { recursive: true, force: true }); }
