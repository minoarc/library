// SPDX-License-Identifier: GPL-3.0-only
// src/kinds.mjs: the file kinds and the addresses of their apps.
import assert from 'assert/strict';
import { KINDS, MINOARC_SITE, appUrl, fileAddress, kindOfFileName, readAddress } from '../src/core/kinds.mjs';

assert.deepEqual(Object.keys(KINDS), ['song', 'layer', 'graphics']);
assert.equal(KINDS.song.app, 'voices');
assert.equal(KINDS.graphics.app, 'pixels');
assert.equal(KINDS.layer.app, 'layers');
assert.equal(kindOfFileName('world.RLAY'), 'layer');
assert.equal(appUrl('layer', {project:'p1',file:'l1'}), 'https://minoarc.com/layers/?project=p1&layer=l1');
assert.equal(KINDS.graphics.many, 'graphics files');
for (const k of Object.values(KINDS)) for (const f of ['label', 'plural', 'one', 'many', 'folder', 'ext', 'app', 'appName', 'param']) assert.equal(typeof k[f], 'string', f);
console.log('ok the kinds: songs in Voices, graphics in Pixels');

assert.equal(kindOfFileName('Theme.RSNG'), 'song');
assert.equal(kindOfFileName('hero.rgfx'), 'graphics');
assert.equal(kindOfFileName('notes.txt'), null);
console.log('ok the kind of a file name');

assert.equal(fileAddress('song', 'p1', 's1'), '?project=p1&song=s1');
assert.equal(fileAddress('graphics', 'p1', 'g1', '?project=old&graphics=x&zoom=4'), '?project=p1&graphics=g1&zoom=4', 'other parameters kept');
assert.equal(fileAddress('song', 'p1', null, '?song=s9'), '?project=p1');
assert.equal(fileAddress('song', null, null, '?project=p&song=s'), '');
assert.equal(fileAddress('song', 'a b', 'c&d'), '?project=a+b&song=c%26d');
assert.deepEqual(readAddress('song', '?project=p1&song=s1&graphics=g'), { project: 'p1', file: 's1' });
assert.deepEqual(readAddress('graphics', '?project=p1&song=s1'), { project: 'p1', file: null });
assert.deepEqual(readAddress('graphics', ''), { project: null, file: null });
console.log('ok a file\'s address: written, merged and read');

assert.equal(appUrl('song', { project: 'p1' }), 'https://minoarc.com/voices/?project=p1');
assert.equal(appUrl('graphics', { project: 'p1', file: 'g1', site: 'http://127.0.0.1:8080/' }), 'http://127.0.0.1:8080/pixels/?project=p1&graphics=g1');
assert.equal(appUrl('graphics'), MINOARC_SITE + 'pixels/');
console.log('ok the address of an app, on the live site or another');

assert.throws(() => fileAddress('picture', 'p', 'f'), /There is no file kind "picture" \(the kinds are song, layer, graphics\)/);
assert.throws(() => appUrl('toString'), /no file kind/);
console.log('ok an unknown kind is refused');
