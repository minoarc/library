// SPDX-License-Identifier: GPL-3.0-only
// src/core/tools.mjs: schema builders, input checks and the tool API.
import assert from 'assert/strict';
import { checkInput, makeToolApi, plainJson, schema as S, toolInfo } from '../src/core/tools.mjs';

const thing = S.obj({ n: S.int('A number.', 0, 15, 3), name: S.str('A name.', { maxLength: 4 }), mode: S.str('Mode.', { enum: ['a', 'b'] }),
  list: S.list(S.int('Item.', 0, 9), 'Items.', { minItems: 1, maxItems: 2 }), x: S.num('X.', 0), flag: S.bool('Flag.', false) }, ['name']);
assert.deepEqual(checkInput(thing, { name: 'ab' }), { name: 'ab', n: 3, flag: false }, 'defaults filled in');
const input = { name: 'ab', list: [1] }, out = checkInput(thing, input);
assert.notEqual(out.list, input.list, 'a copy');
const refuses = (v, re) => assert.throws(() => checkInput(thing, v), re);
refuses({ name: 'ab', n: 'x' }, /^Error: input\.n must be a whole number, not "x"\.$/);
refuses({ name: 'ab', n: 16 }, /input\.n must be from 0 to 15, not 16/);
refuses({ name: 'ab', x: -1 }, /input\.x must be 0 or more, not -1/);
refuses({ name: 'ab', x: Infinity }, /input\.x must be a finite number/);
refuses({ name: 'abcde' }, /input\.name is 5 characters long; 4 at most/);
refuses({ name: 'ab', mode: 'c' }, /input\.mode must be one of "a", "b", not "c"/);
refuses({ name: 'ab', list: [] }, /input\.list needs at least 1 item\./);
refuses({ name: 'ab', list: [1, 2, 3] }, /input\.list has 3 items; 2 at most/);
refuses({ name: 'ab', list: [10] }, /input\.list\[0\] must be from 0 to 9/);
refuses({}, /input\.name is required: A name\./);
refuses({ name: 'ab', rows: 1 }, /input has no field "rows"; its fields are n, name, mode, list, x, flag/);
refuses(null, /input must be an object, not null/);
assert.deepEqual(checkInput(thing, { name: 'ab', n: undefined }), { name: 'ab', n: 3, flag: false }, 'an undefined field is left out');
console.log('ok input checks: types, ranges, lengths, enums, lists, required and unknown fields, defaults');

const note = S.oneOf([S.int('MIDI note.', 0, 127), S.str('Note name.', { maxLength: 3 })]);
assert.equal(checkInput(note, 60), 60);
assert.equal(checkInput(note, 'C-4'), 'C-4');
assert.throws(() => checkInput(note, 200), /must be from 0 to 127/, 'the message of the choice of the value\'s type');
assert.throws(() => checkInput(note, 'C#-4'), /4 characters long/);
assert.throws(() => checkInput(S.obj({ m: S.int('M.', 1, 2) }), { m: 1.5 }), /input\.m must be a whole number, not 1\.5/);
assert.throws(() => checkInput(S.obj({ c: { type: ['integer', 'string'] } }), { c: true }), /must be a whole number or a string, not true/);
console.log('ok oneOf and several types');

assert.deepEqual(plainJson({ a: new Uint8Array([1, 2]), b: [new Int16Array([-1])] }), { a: [1, 2], b: [[-1]] });
assert.deepEqual(toolInfo({ name: 'a', title: 'A', description: 'd', inputSchema: {}, run() {} }), { name: 'a', title: 'A', description: 'd', inputSchema: {}, readOnly: false });
console.log('ok plain JSON and tool info');

let state = { n: 0 }, log = [];
const tools = [
  { name: 'getN', title: 'Get', description: 'Get n.', inputSchema: S.obj({}), readOnly: true, run: (i, ctx) => ({ n: ctx.state.n }) },
  { name: 'addN', title: 'Add', description: 'Add to n.', inputSchema: S.obj({ by: S.int('By.', 1, 10, 1) }), run: (i, ctx) => { ctx.state.n += i.by; if (ctx.state.n > 5) throw new Error('too big'); return ctx.state.n; } },
  { name: 'noop', title: 'Nothing', description: 'Returns nothing.', inputSchema: S.obj({}), run: () => undefined },
  { name: 'bytes', title: 'Bytes', description: 'Typed arrays.', inputSchema: S.obj({}), readOnly: true, run: async () => ({ b: new Uint8Array([7]) }) },
];
const api = makeToolApi({ tools, version: 3, app: 'test', context: () => ({ state }),
  async transaction(name, run) { const before = { ...state }; log.push('step ' + name); try { const r = await run(); log.push('changed ' + name); return r; } catch (e) { state = before; log.push('rolled back'); throw e; } } });
assert.equal(api.version, 3);
assert.equal(api.app, 'test');
assert.deepEqual(api.tools.map((t) => t.name), ['getN', 'addN', 'noop', 'bytes']);
assert.ok(!('run' in api.tools[0]));
assert.deepEqual(await api.getN(), { n: 0 });
assert.deepEqual(await api.addN({ by: 2 }), { result: 2 }, 'a number becomes { result }');
assert.deepEqual(await api.call('addN'), { result: 3 }, 'the default filled in');
await assert.rejects(api.addN({ by: 5 }), /too big/);
assert.deepEqual(await api.getN(), { n: 3 }, 'rolled back');
assert.deepEqual(await api.noop(), {}, 'nothing becomes {}');
assert.deepEqual(await api.bytes(), { b: [7] });
assert.deepEqual(log, ['step addN', 'changed addN', 'step addN', 'changed addN', 'step addN', 'rolled back', 'step noop', 'changed noop'], 'only changing tools go through the transaction');
await assert.rejects(api.call('nope'), /There is no tool "nope"\. The tools are: getN, addN, noop, bytes\./);
await assert.rejects(api.addN({ by: 0 }), /input\.by must be from 1 to 10/);
assert.throws(() => makeToolApi({ tools: [tools[0], tools[0]] }), /defined twice/);
assert.throws(() => makeToolApi({ tools: [{ ...tools[0], name: 'Get-N' }] }), /not camelCase/);
assert.deepEqual(await makeToolApi({ tools: [tools[2]] }).noop(), {}, 'no transaction: the tool just runs');
console.log('ok the tool API: calls, results, the transaction and its rollback, refused names');
