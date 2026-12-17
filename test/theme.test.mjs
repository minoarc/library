// SPDX-License-Identifier: GPL-3.0-only
// src/minoarc-theme.css: the shared palette and frame, dark and light.
import assert from 'assert/strict';
import fs from 'fs';

const css = fs.readFileSync(new URL('../src/browser/minoarc-theme.css', import.meta.url), 'utf8');
const bare = css.replace(/\/\*[\s\S]*?\*\//g, '');
assert.equal((bare.match(/{/g) || []).length, (bare.match(/}/g) || []).length, 'braces balance');
assert.ok(!/<\/style/i.test(css), 'no end of a style element, so it can be inlined');

const block = (re) => { const m = bare.match(re); assert.ok(m, String(re)); return m[1]; };
const vars = (text) => Object.fromEntries([...text.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const dark = vars(block(/^:root\s*{([^}]*)}/m));
const light = vars(block(/:root:not\(\[data-theme="dark"\]\)\s*{([^}]*)}/));
for (const v of ['--bg', '--panel', '--panel2', '--text', '--dim', '--faint', '--line', '--accent', '--accent-text', '--warn', '--ok',
  '--beat', '--bar', '--cur', '--curcell', '--play', '--note', '--inst', '--vol', '--fx', '--raw']) {
  assert.match(dark[v] || '', /^#[0-9a-f]{3,6}$/, 'dark ' + v);
  assert.match(light[v] || '', /^#[0-9a-f]{3,6}$/, 'light ' + v);
}
assert.deepEqual(Object.keys(light).sort(), Object.keys(dark).filter((v) => v !== '--mono').sort(), 'light sets every colour dark sets');
assert.equal(dark['--accent'], '#ff4fd8');
console.log('ok the palette: every colour in dark and light');

for (const sel of ['body', 'header h1 svg', 'button.add', 'button.edit', 'button.del', 'dialog', 'footer', '.sr'])
  assert.ok(bare.includes('\n' + sel + ' {'), sel);
assert.match(bare, /button\.add \{[^}]*var\(--ok\)/);
assert.match(bare, /button\.edit \{[^}]*var\(--inst\)/);
assert.match(bare, /button\.del \{[^}]*var\(--warn\)/);
console.log('ok the frame: header, logo, buttons (green, blue, red), dialogs, footer');
