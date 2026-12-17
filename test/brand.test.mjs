// SPDX-License-Identifier: GPL-3.0-only
// src/core/brand.mjs: the logo and favicon markup.
import assert from 'assert/strict';
import { MINOARC_FAVICON, MINOARC_LOGO_SVG, minoarcTitle } from '../src/core/brand.mjs';

assert.match(MINOARC_LOGO_SVG, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 56 8"[^>]* role="img" aria-label="Minoarc">/);
assert.match(MINOARC_LOGO_SVG, /<linearGradient id="minoarc-logo"/);
assert.ok(MINOARC_LOGO_SVG.endsWith('</svg>'));
assert.match(MINOARC_FAVICON, /^<link rel="icon" href="data:image\/svg\+xml,[^"]+">$/);
assert.equal(minoarcTitle('Pixels'), `<h1>${MINOARC_LOGO_SVG}<span>Pixels</span></h1>`);
assert.ok(minoarcTitle('<b>').endsWith('<span>&#60;b&#62;</span></h1>'), 'the name escaped');
console.log('ok brand: the logo, the favicon and the header title');
