// SPDX-License-Identifier: GPL-3.0-only
// src/text.mjs: escaping, counted nouns, sizes and dates.
import assert from 'assert/strict';
import { escapeHtml, formatAgo, formatDate, formatSize, plural } from '../src/core/text.mjs';

assert.equal(escapeHtml(`<a href="x" title='y'>&</a>`), '&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
assert.equal(escapeHtml(42), '42');
console.log('ok HTML escaping, both quotes too');

assert.equal(plural(1, 'song'), '1 song');
assert.equal(plural(0, 'song'), '0 songs');
assert.equal(plural(3, 'graphics file', 'graphics files'), '3 graphics files');
console.log('ok counted nouns');

assert.equal(formatSize(0), '0 B');
assert.equal(formatSize(1023), '1023 B');
assert.equal(formatSize(1536), '1.5 KB');
assert.equal(formatSize(49152), '48 KB');
assert.equal(formatSize(2.3 * 1024 * 1024), '2.3 MB');
console.log('ok file sizes');

const day = Date.UTC(2026, 11, 17, 12);
assert.equal(formatDate(day, 'en-GB'), '17 Dec 2026');
assert.equal(formatDate(day, 'en-US'), 'Dec 17, 2026');
assert.equal(formatAgo(day, day + 10e3), 'just now');
assert.equal(formatAgo(day, day + 5 * 60e3), '5 min ago');
assert.equal(formatAgo(day, day + 3 * 3600e3), '3 h ago');
assert.equal(formatAgo(day, day + 2 * 86400e3), '2 d ago');
assert.equal(formatAgo(day, day + 40 * 86400e3, 'en-GB'), '17 Dec 2026');
assert.equal(formatAgo(day + 5000, day), 'just now', 'a time in the future');
console.log('ok dates and how long ago');
