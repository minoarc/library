// SPDX-License-Identifier: GPL-3.0-only
// src/core/ is plain JavaScript that runs without a browser: every module
// loads and works in a Node process with the browser globals removed (Node
// itself has some, such as navigator), names none of them in its code, and
// imports nothing from src/browser/.
import assert from 'assert/strict';
import { execFileSync } from 'child_process';
import fs from 'fs';

const CORE = new URL('../src/core/', import.meta.url);
const modules = fs.readdirSync(CORE).filter((n) => n.endsWith('.mjs')).sort();
assert.ok(modules.length >= 7, 'core holds the modules');
assert.deepEqual(fs.readdirSync(CORE).filter((n) => !n.endsWith('.mjs')), [], 'core holds only ES modules');

const BROWSER = ['window', 'document', 'navigator', 'location', 'history', 'indexedDB', 'localStorage', 'sessionStorage', 'self',
  'CompressionStream', 'DecompressionStream', 'Blob', 'File', 'FileReader', 'URL\\.createObjectURL', 'showSaveFilePicker', 'showOpenFilePicker',
  'HTMLElement', 'Image', 'ImageData', 'OffscreenCanvas', 'atob', 'btoa', 'fetch', 'alert', 'requestAnimationFrame'];
const named = new RegExp(`(?<![.\\w$'"])(${BROWSER.join('|')})\\b(?!\\s*:)`);
for (const m of modules) {
  const code = fs.readFileSync(new URL(m, CORE), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/.*$/gm, '')
    .replace(/`(?:\\.|[^`\\])*`|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"/g, '""');
  const hit = code.match(named);
  assert.ok(!hit, `core/${m} uses the browser's ${hit && hit[1]}`);
  for (const imp of fs.readFileSync(new URL(m, CORE), 'utf8').matchAll(/^import [^;]* from '([^']+)';$/gm))
    assert.match(imp[1], /^\.\/[\w-]+\.mjs$/, `core/${m} imports only its siblings in core/, not ${imp[1]}`);
}
console.log(`ok core: ${modules.length} modules name no browser API and import only each other`);

// Load and use each one with the browser globals gone.
const script = `
for (const g of ${JSON.stringify(BROWSER.filter((g) => /^\w+$/.test(g)))}) { try { delete globalThis[g]; } catch {} if (g in globalThis) Object.defineProperty(globalThis, g, { value: undefined, configurable: true }); }
const core = ${JSON.stringify(CORE.href)};
const m = {};
for (const f of ${JSON.stringify(modules)}) m[f] = await import(core + f);
const { writeChunks, readChunks } = m['chunks.mjs'];
const { zlibDeflate, zlibInflate } = m['deflate.mjs'];
const { encodePng, decodePng } = m['png.mjs'];
const { bytesToBase64, base64ToBytes } = m['base64.mjs'];
const { appUrl } = m['kinds.mjs'];
const { mcpContent, registerWebMcp } = m['webmcp.mjs'];
const { escapeHtml, formatSize } = m['text.mjs'];
const data = new TextEncoder().encode('minoarc '.repeat(50));
if (zlibInflate(zlibDeflate(data)).length !== data.length) throw new Error('deflate');
const png = encodePng({ width: 2, height: 1, argb: new Uint32Array([0xFFFF0000, 0xFF00FF00]) });
if (decodePng(png).width !== 2) throw new Error('png');
if (base64ToBytes(bytesToBase64(data)).length !== data.length) throw new Error('base64');
if (!appUrl('song', { project: 'p' }).endsWith('/voices/?project=p')) throw new Error('kinds');
if (!mcpContent({ a: 1 }).content) throw new Error('webmcp');
if (registerWebMcp({ tools: [] }).form !== null) throw new Error('webmcp without a browser');
if (escapeHtml('<') !== '&lt;' || formatSize(2048) !== '2.0 KB') throw new Error('text');
if (typeof writeChunks !== 'function' || typeof readChunks !== 'function') throw new Error('chunks');
console.log('loaded ' + Object.keys(m).length);
`;
const outText = execFileSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8' });
assert.equal(outText.trim(), `loaded ${modules.length}`);
console.log(`ok core: every module loads and works in Node with no browser globals (navigator and the rest removed)`);
