// SPDX-License-Identifier: GPL-3.0-only
// src/node/ (Node only: root-files.mjs) and the MCP server core (src/core/mcp.mjs).
import assert from 'assert/strict';
import { EventEmitter } from 'events';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { MCP_PROTOCOLS, makeMcpHandler, serveMcpLines } from '../src/core/mcp.mjs';
import { makeToolApi, schema as S } from '../src/core/tools.mjs';
import { rootFiles } from '../src/node/root-files.mjs';
import { bundle, compareLibrary, copyLibrary, fillPage, moduleScript } from '../src/node/build-tools.mjs';
import { serveDir } from '../src/node/serve.mjs';
import vm from 'vm';

// node/ imports only Node's own modules, so an app copies a file of it on its own.
const NODE = new URL('../src/node/', import.meta.url);
for (const m of fs.readdirSync(NODE)) {
  assert.match(m, /\.mjs$/, 'node holds only ES modules');
  for (const imp of fs.readFileSync(new URL(m, NODE), 'utf8').matchAll(/^import [^;]* from '([^']+)';$/gm))
    assert.match(imp[1], /^(node:)?(fs|path|os|url|events|crypto|http)$/, `node/${m} imports only Node's own modules, not ${imp[1]}`);
}
console.log('ok node: its modules import only Node\'s own modules');

// ---------------------------------------------------------------- the root folder
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'minoarc-lib-')));
const root = path.join(tmp, 'root'), outside = path.join(tmp, 'outside');
try {
  fs.mkdirSync(path.join(root, 'sub'), { recursive: true }); fs.mkdirSync(outside);
  fs.writeFileSync(path.join(outside, 'secret.rgfx'), 'secret');
  fs.writeFileSync(path.join(root, 'in.rgfx'), 'in');
  fs.writeFileSync(path.join(root, 'notes.txt'), 'notes');
  fs.symlinkSync(path.join(outside, 'secret.rgfx'), path.join(root, 'link.rgfx'));
  fs.symlinkSync(outside, path.join(root, 'out'));
  fs.symlinkSync(path.join(root, 'notes.txt'), path.join(root, 'notes.rgfx'));
  fs.symlinkSync(path.join(root, 'in.rgfx'), path.join(root, 'alias.rgfx'));
  fs.symlinkSync(path.join(root, 'gone.rgfx'), path.join(root, 'dangling.rgfx'));
  const files = rootFiles(root, { maxRead: 1000 });
  assert.equal(files.root, root);
  assert.deepEqual(files.read('in.rgfx', '.rgfx'), { bytes: new Uint8Array(Buffer.from('in')), path: 'in.rgfx' });
  assert.equal(files.read('alias.rgfx').path, 'in.rgfx', 'a link inside the root is read');
  assert.deepEqual(files.write('sub/new.rgfx', new Uint8Array([1, 2]), ['.rgfx']), { path: 'sub/new.rgfx', bytes: 2 });
  assert.equal(files.resolve('notes.txt'), path.join(root, 'notes.txt'), 'no extensions named: any file');
  const refused = (fn, re) => assert.throws(fn, re);
  refused(() => files.read('../outside/secret.rgfx'), /is outside the root folder/);
  refused(() => files.read(path.join(outside, 'secret.rgfx')), /is outside the root folder/);
  refused(() => files.read('link.rgfx'), /leads outside the root folder \(through a link\)/);
  refused(() => files.write('out/new.rgfx', new Uint8Array(1)), /leads outside the root folder/);
  refused(() => files.write('link.rgfx', new Uint8Array(1)), /link/);
  refused(() => files.write('notes.rgfx', new Uint8Array(1), '.rgfx'), /leads to notes\.txt, which is not a \.rgfx file/);
  refused(() => files.write('alias.rgfx', new Uint8Array(1), '.rgfx'), /is a symbolic link; files are not written through links/);
  refused(() => files.write('notes.txt', new Uint8Array(1), '.rgfx'), /this tool writes \.rgfx files only/);
  refused(() => files.read('in.rgfx', ['.png', '.bin']), /reads \.png or \.bin files only/);
  refused(() => files.read('missing.rgfx'), /missing\.rgfx does not exist/);
  refused(() => files.read('dangling.rgfx'), /a link that leads nowhere/);
  refused(() => files.write('no/such/x.rgfx', new Uint8Array(1)), /The folder of no\/such\/x\.rgfx does not exist/);
  refused(() => files.read('sub'), /sub is not a file/);
  refused(() => files.read(''), /path must be a file path/);
  refused(() => files.read('a\0b'), /NUL/);
  fs.writeFileSync(path.join(root, 'big.rgfx'), Buffer.alloc(1001));
  refused(() => files.read('big.rgfx'), /1001 bytes; files above 1000 bytes are not read/);
  assert.equal(fs.readFileSync(path.join(outside, 'secret.rgfx'), 'utf8'), 'secret', 'nothing written outside');
  assert.equal(fs.readFileSync(path.join(root, 'in.rgfx'), 'utf8'), 'in', 'nothing written through a link');
  assert.throws(() => rootFiles(path.join(tmp, 'nope')), /does not exist/);
  assert.throws(() => rootFiles(path.join(root, 'in.rgfx')), /is not a folder/);
  console.log('ok root files: inside the root only, through links and back, extensions, sizes, no writes through links');
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }

// ---------------------------------------------------------------- the MCP handler
const api = makeToolApi({ tools: [
  { name: 'echo', title: 'Echo', description: 'Gives the text back.', readOnly: true, inputSchema: S.obj({ text: S.str('Text.') }, ['text']), run: (i) => ({ text: i.text }) },
  { name: 'boom', title: 'Boom', description: 'Fails.', inputSchema: S.obj({}), run: () => { throw new Error('it broke'); } },
] });
const handle = makeMcpHandler({ api, name: 'minoarc-test', title: 'Test', version: 7, instructions: 'Hi.' });
const rpc = (method, params, id = 1) => handle({ jsonrpc: '2.0', id, method, params });
const init = (await rpc('initialize', { protocolVersion: '2025-06-18' })).result;
assert.deepEqual(init, { protocolVersion: '2025-06-18', capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'minoarc-test', title: 'Test', version: '7' }, instructions: 'Hi.' });
assert.equal((await rpc('initialize', { protocolVersion: '1999-01-01' })).result.protocolVersion, MCP_PROTOCOLS[0]);
assert.deepEqual((await rpc('ping')).result, {});
const listed = (await rpc('tools/list')).result.tools;
assert.deepEqual(listed.map((t) => [t.name, t.annotations.readOnlyHint, t.annotations.destructiveHint]), [['echo', true, false], ['boom', false, true]]);
assert.deepEqual((await rpc('tools/call', { name: 'echo', arguments: { text: 'hi' } })).result, { content: [{ type: 'text', text: '{"text":"hi"}' }], structuredContent: { text: 'hi' } });
const bad = (await rpc('tools/call', { name: 'echo', arguments: {} })).result;
assert.ok(bad.isError && /text is required/.test(bad.content[0].text), 'a bad input is an error result');
assert.deepEqual((await rpc('tools/call', { name: 'boom', arguments: {} })).result, { content: [{ type: 'text', text: 'it broke' }], isError: true });
for (const [m, p, code, what] of [['tools/call', { name: 'nope' }, -32602, 'an unknown tool'], ['tools/call', {}, -32602, 'no name'],
  ['tools/call', { name: 'echo', arguments: [1] }, -32602, 'arguments not an object'], ['resources/list', {}, -32601, 'an unknown method'], ['ping', [1], -32602, 'params not an object']])
  assert.equal((await rpc(m, p)).error.code, code, what);
assert.equal(await handle({ jsonrpc: '2.0', method: 'notifications/initialized' }), null, 'a notification gets no answer');
assert.deepEqual(await handle({ id: 3, method: 'ping' }), { jsonrpc: '2.0', id: 3, error: { code: -32600, message: 'Invalid request: a JSON-RPC 2.0 message with a method is expected.' } });
const custom = makeMcpHandler({ api, name: 'x', title: 'X', version: '1', annotations: (t) => ({ title: t.title, readOnlyHint: true }) });
assert.deepEqual(custom.tools[1].annotations, { title: 'Boom', readOnlyHint: true }, 'an app\'s own annotations');
console.log('ok MCP handler: initialize, ping, tools/list, tools/call and its errors, notifications, bad requests');

// ---------------------------------------------------------------- the stdio transport
const input = new EventEmitter();
let written = '', ended = false;
serveMcpLines(handle, { input, write: (s) => { written += s; }, onEnd: () => { ended = true; } });
input.emit('data', '{"jsonrpc":"2.0","id":1,"method":"ping"}\r\n{"jsonrpc":"2.0","method":"notifications/initialized"}\n\nnot json\n[{"jsonrpc":"2.0","id":2,"method":"ping"},{"jsonrpc":"2.0","method":"x"}]\n[]\n{"jsonrpc":"2.0","id":4,');
input.emit('data', '"method":"tools/call","params":{"name":"echo","arguments":{"text":"a"}}}');
input.emit('end');
await new Promise((r) => setTimeout(r, 20));
const lines = written.trim().split('\n').map((l) => JSON.parse(l));
assert.deepEqual(lines.map((l) => (Array.isArray(l) ? l.map((x) => x.id) : l.error ? l.error.code : l.id)), [1, -32700, [2], -32600, 4], 'answers in order: a ping, a parse error, a batch, an empty batch, a last line without a newline');
assert.ok(ended, 'onEnd after the last answer');
console.log('ok MCP stdio: lines, CRLF, parse errors, batches, a last line without a newline, in order');

// ---------------------------------------------------------------- the build tools
const app = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'minoarc-app-')));
try {
  const put = (f, text) => { fs.mkdirSync(path.dirname(path.join(app, f)), { recursive: true }); fs.writeFileSync(path.join(app, f), text); };
  put('lib/b.mjs', "export const B = 2;\n");
  put('lib/c.mjs', "import { B } from './b.mjs';\nexport function c() { return B + 1; }\n");
  put('src/a.js', "import { c } from '../lib/c.mjs';\nexport async function a() { return c() * 10; }\n");
  put('src/index.js', "import { B } from '../lib/b.mjs';\nimport { c } from '../lib/c.mjs';\nimport { a } from './a.js';\nconst APP = { B, c, a };\nexport default APP;\n");
  const js = bundle(app, 'APP');
  const g = {}; vm.runInNewContext(js, { globalThis: g });
  assert.equal(g.APP.c(), 3);
  assert.equal(await g.APP.a(), 30);
  assert.deepEqual([...js.matchAll(/^\/\/ ---- (.+)$/gm)].map((m) => m[1]), ['lib/b.mjs', 'lib/c.mjs', 'src/a.js', 'src/index.js'], 'in the order index imports them');
  put('src/a.js', "export * from './x.js';\n");
  assert.throws(() => bundle(app, 'APP'), /src\/a\.js: "export \* from '\.\/x\.js';" is not a form scripts\/build\.mjs can join/);
  put('src/index.js', "import { c } from '../lib/c.mjs';\nconst APP = { c };\nexport default APP;\n");
  assert.throws(() => bundle(app, 'APP'), /lib\/c\.mjs imports lib\/b\.mjs, which src\/index\.js must import too/);
  const m = {}; vm.runInNewContext(moduleScript(app, 'lib/b.mjs', 'MinoarcB'), { globalThis: m });
  assert.deepEqual({ ...m.MinoarcB }, { B: 2 });
  assert.throws(() => moduleScript(app, 'lib/c.mjs', 'X'), /imports are not joined here/);
  put('page/index.html', '<script>/*JS*/</script><style>/*CSS*/</style>');
  assert.equal(fillPage(app, 'page/index.html', [['/*JS*/', 'a("</script>")'], ['/*CSS*/', () => 'b{}']]), '<script>a("<\\/script>")</script><style>b{}</style>');
  assert.throws(() => fillPage(app, 'page/index.html', [['/*NONE*/', '']]), /page\/index\.html must hold \/\*NONE\*\/ once/);
  put('page/mark.html', '<h1><!--LOGO--></h1>');
  assert.equal(fillPage(app, 'page/mark.html', [['<!--LOGO-->', '<svg></svg>', 'html']]), '<h1><svg></svg></h1>', 'markup goes in as it is');
  const lib = path.join(app, 'library');
  put('library/core/b.mjs', 'export const B = 3;\n'); put('library/browser/s.js', 's'); put('lib/old.js', 'old');
  assert.deepEqual(compareLibrary(app, lib, ['core/b.mjs', 'browser/s.js']).map((r) => [r.lib, !!r.same, !!r.stray]),
    [['lib/b.mjs', false, false], ['lib/s.js', false, false], ['lib/c.mjs', false, true], ['lib/old.js', false, true]], 'differing, missing and stray copies');
  assert.deepEqual(copyLibrary(app, lib, ['core/b.mjs', 'browser/s.js']).slice(0, 2), ['lib/b.mjs: copied from core/b.mjs', 'lib/s.js: copied from browser/s.js']);
  assert.ok(compareLibrary(app, lib, ['core/b.mjs', 'browser/s.js']).filter((r) => !r.stray).every((r) => r.same), 'the same after copying');
  assert.throws(() => copyLibrary(app, lib, ['core/none.mjs']), /none\.mjs is missing/);
  console.log('ok build tools: bundle in import order, refused forms, moduleScript, fillPage, library copies compared and copied');

  // ---------------------------------------------------------------- serve
  put('dist/index.html', '<p>hi</p>'); put('dist/x.wasm', 'w'); put('secret.txt', 'no');
  const server = serveDir(path.join(app, 'dist'), 0, { log: () => {} });
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const get = async (p) => { const r = await new Promise((ok) => http.get(base + p, ok)); let b = ''; for await (const c of r) b += c; return [r.statusCode, r.headers['content-type'], b]; };
  assert.deepEqual(await get('/'), [200, 'text/html; charset=utf-8', '<p>hi</p>']);
  assert.equal((await get('/x.wasm'))[1], 'application/wasm');
  assert.equal((await get('/../secret.txt'))[0], 404, 'nothing outside dir');
  assert.equal((await get('/%2e%2e/secret.txt'))[0], 404, 'nor through an encoded ..');
  assert.equal((await get('/%E0%A4%A'))[0], 400, 'a bad escape is a 400, not a crash');
  assert.equal((await get('/none.html'))[0], 404);
  assert.equal(server.address().address, '127.0.0.1', 'this computer only');
  server.close();
  console.log('ok serve: files inside dir with their types, 127.0.0.1 only, .. refused, bad addresses answered');
} finally { fs.rmSync(app, { recursive: true, force: true }); }
