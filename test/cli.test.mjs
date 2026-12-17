// SPDX-License-Identifier: GPL-3.0-only
// src/core/cli.mjs: a converter's command line.
import assert from 'assert/strict';
import { parseArgs, positive, TEXT_OPTIONS } from '../src/core/cli.mjs';

const usage = 'usage: x in [-o out]';
const options = { ...TEXT_OPTIONS, '--exact': 'flag', '--skip-empty': 'flag', '--seconds': positive,
  '--song': (v, o, a) => Math.round(positive(v, o, a)), '--drop': (v, o) => { o.drop.push(+v); } };
const parse = (...argv) => parseArgs(argv, { usage, options, defaults: { drop: [] } });

assert.deepEqual(parse('a.mod'), { help: false, input: 'a.mod', opt: { drop: [] } });
assert.deepEqual(parse('a.mod', '-o', 'b', '--exact', '--name', 'N', '--seconds', '2.5', '--song', '2.6', '--skip-empty', '--drop', '3', '--drop', '4').opt,
  { drop: [3, 4], output: 'b', exact: true, name: 'N', seconds: 2.5, song: 3, skipEmpty: true });
assert.equal(parse('--output', 'b', 'a').opt.output, 'b', '--output is -o');
assert.equal(parse('-o', 'first', 'a', '-o', 'second').opt.output, 'second', 'the last one counts');
console.log('ok cli: input, -o/--output, flags, text, functions, camelCase keys, lists through opt');

assert.equal(parse('-h').help, true);
assert.equal(parse('a', '--help', '--bogus').help, true, 'help wins over what follows');
assert.throws(() => parse(), (e) => e.message === usage, 'no input: the usage');
assert.throws(() => parse('a', 'b'), (e) => e.message === usage, 'two inputs: the usage');
assert.throws(() => parse('a', '--bogus'), (e) => e.message === `unknown option --bogus\n${usage}`);
assert.throws(() => parse('a', '-o'), /^Error: -o needs a value$/);
assert.throws(() => parse('a', '--seconds', '0'), /^Error: --seconds needs a number above 0$/);
assert.throws(() => parse('a', '--seconds', 'x'), /--seconds needs a number above 0/);
assert.throws(() => parseArgs(['a', '--x'], { usage, options: { '--x': 'bool' } }), /--x has no kind/);
assert.throws(() => parse('a', 'toString'), (e) => e.message === usage, 'an object key is not an option');
assert.throws(() => parse('a', '--constructor'), /unknown option --constructor/);
console.log('ok cli: help, the usage on a missing or extra input, unknown options, missing values, bad numbers');
