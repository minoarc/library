// SPDX-License-Identifier: GPL-3.0-only
// src/webmcp.mjs: each WebMCP form with fake browser objects, and mcpContent.
import assert from 'assert/strict';
import { mcpContent, registerWebMcp } from '../src/core/webmcp.mjs';

// A small tool table: one reading tool, one changing tool, one that draws.
const calls = [];
const api = {
  tools: [
    { name: 'getThing', title: 'Read the thing', description: 'Reads it.', inputSchema: { type: 'object', properties: {} }, readOnly: true },
    { name: 'setThing', title: 'Change the thing', description: 'Changes it.', inputSchema: { type: 'object', properties: { n: { type: 'integer' } } }, readOnly: false },
    { name: 'drawThing', title: 'Draw the thing', description: 'Draws it.', inputSchema: { type: 'object', properties: {} }, readOnly: true },
  ],
  async call(name, input) {
    calls.push([name, input]);
    if (name === 'setThing' && !(input.n >= 0)) throw new Error('input.n must be 0 or more.');
    if (name === 'drawThing') return { width: 2, height: 1, dataUrl: 'data:image/png;base64,AAAA' };
    return { name, ok: true };
  },
};

// mcpContent
assert.deepEqual(mcpContent({ a: 1 }), { content: [{ type: 'text', text: '{"a":1}' }], structuredContent: { a: 1 } });
const img = mcpContent({ width: 2, dataUrl: 'data:image/png;base64,QUJD' });
assert.deepEqual(img.content[0], { type: 'image', data: 'QUJD', mimeType: 'image/png' });
assert.deepEqual(img.structuredContent, { width: 2 });
assert.equal(JSON.parse(img.content[1].text).width, 2);
const b64 = mcpContent({ png: 'QUJD', width: 3 });
assert.deepEqual(b64, { content: [{ type: 'image', data: 'QUJD', mimeType: 'image/png' }, { type: 'text', text: '{"width":3}' }], structuredContent: { width: 3 } });
assert.equal(mcpContent({ dataUrl: 'data:text/plain,hi' }).content[0].type, 'text', 'only a PNG data URL is a picture');
assert.deepEqual(mcpContent(null), { content: [{ type: 'text', text: 'null' }], structuredContent: null });
console.log('ok mcpContent: JSON text, and a PNG data URL or base64 png as an image item');

// toolManager comes first, with the draft's shape
{
  const reg = [];
  let waited = null;
  const tm = { registerTool: (tool, opts) => { reg.push({ tool, opts }); return Promise.resolve(); }, waitForToolsUntil: (p) => { waited = p; } };
  const w = registerWebMcp(api, { window: { toolManager: tm, modelContext: { registerTool: () => assert.fail('toolManager comes first') } } });
  await w.ready;
  assert.equal(w.form, 'toolManager');
  assert.equal(w.tools, 3);
  assert.equal(reg.length, 3);
  assert.ok(waited instanceof Promise);
  const g = reg[0].tool, nl = g.naturalLanguageProperties;
  assert.ok(nl.title === 'Read the thing' && nl.inputSchema.type === 'object' && nl.outputSchema.type === 'object' && nl.annotations.readOnlyHint === true && !('description' in g));
  assert.equal(reg[1].tool.naturalLanguageProperties.annotations.readOnlyHint, false);
  assert.deepEqual(await reg[1].tool.execute({ n: 3 }), { name: 'setThing', ok: true });
  assert.deepEqual(calls.at(-1), ['setThing', { n: 3 }]);
  assert.deepEqual(await reg[1].tool.execute({ n: -1 }), { error: 'input.n must be 0 or more.' });
  assert.deepEqual(await reg[0].tool.execute(undefined), { name: 'getThing', ok: true }, 'no input is an empty input');
  assert.ok(reg.every((x) => x.opts.signal && !x.opts.signal.aborted));
  w.unregister();
  assert.ok(reg.every((x) => x.opts.signal.aborted));
  console.log('ok toolManager: first, the draft\'s shape, calls, errors as { error }, unregister');
}

// a refused tool does not stop the rest, and nothing is left unhandled
{
  const seen = [];
  const tm = { registerTool: (t) => { seen.push(t.name); if (t.name === 'getThing') throw new Error('no'); return Promise.reject(new Error('no')); } };
  const w = registerWebMcp(api, { window: { toolManager: tm } });
  const results = await w.ready;
  assert.equal(w.form, 'toolManager');
  assert.deepEqual(seen, ['getThing', 'setThing', 'drawThing']);
  assert.ok(results.every((r) => r.status === 'rejected'));
  console.log('ok toolManager: a refused tool (thrown or rejected) does not stop the rest');
}

// registerTool on navigator, document or window; the first that has it
for (const where of ['navigator', 'document', 'window']) {
  const reg = [], gone = [];
  const mc = { registerTool: (t) => { reg.push(t); }, unregisterTool: (n) => gone.push(n), provideContext: () => assert.fail('registerTool comes before provideContext') };
  const scope = { window: {}, navigator: {}, document: {} };
  scope[where].modelContext = mc;
  const w = registerWebMcp(api, scope);
  assert.equal(w.form, 'registerTool');
  assert.equal(reg.length, 3);
  const t = reg[0];
  assert.ok(t.title === 'Read the thing' && t.description === 'Reads it.' && t.inputSchema && t.annotations.readOnlyHint === true && !('naturalLanguageProperties' in t));
  const r = await t.execute({});
  assert.ok(r.content[0].type === 'text' && JSON.parse(r.content[0].text).ok && r.structuredContent.ok && !r.isError);
  const pic = await reg[2].execute({});
  assert.ok(pic.content[0].type === 'image' && pic.content[0].data === 'AAAA' && !JSON.stringify(pic).includes('data:image'));
  const e = await reg[1].execute({ n: -1 });
  assert.ok(e.isError === true && e.content[0].text === 'input.n must be 0 or more.');
  w.unregister();
  assert.deepEqual(gone, ['getThing', 'setThing', 'drawThing']);
}
{
  const first = { provideContext: () => assert.fail('a context with registerTool comes first') }, reg = [];
  const w = registerWebMcp(api, { navigator: { modelContext: first }, window: { modelContext: { registerTool: (t) => { reg.push(t); return { unregister: () => reg.pop() }; } } } });
  assert.equal(w.form, 'registerTool');
  w.unregister();
  assert.equal(reg.length, 0, 'unregister through the handles');
}
console.log('ok registerTool: on navigator, document or window, MCP content, isError, unregister by name or handle');

// provideContext last
{
  let given = null, cleared = false;
  const w = registerWebMcp(api, { navigator: { modelContext: { provideContext: (c) => { given = c; }, clearContext: () => { cleared = true; } } } });
  assert.equal(w.form, 'provideContext');
  assert.equal(given.tools.length, 3);
  const r = await given.tools[2].execute({});
  assert.equal(r.content[0].type, 'image');
  w.unregister();
  assert.ok(cleared);
  let last = null;
  registerWebMcp(api, { document: { modelContext: { provideContext: (c) => { last = c; } } } }).unregister();
  assert.deepEqual(last, { tools: [] }, 'without clearContext, an empty list');
  console.log('ok provideContext: every tool at once, unregister clears');
}

// a signal unregisters too
{
  const reg = [], stop = new AbortController();
  const w = registerWebMcp(api, { window: { toolManager: { registerTool: (t, o) => { reg.push(o); } } } }, stop.signal);
  stop.abort();
  assert.ok(reg.every((o) => o.signal.aborted));
  w.unregister();
  const before = new AbortController(); before.abort();
  let gone = 0;
  registerWebMcp(api, { navigator: { modelContext: { registerTool: () => ({ unregister: () => { gone++; } }) } } }, before.signal);
  assert.equal(gone, 3, 'an aborted signal unregisters at once');
  console.log('ok a signal unregisters, also one aborted already');
}

// none
{
  const w = registerWebMcp(api, { window: {}, document: {}, navigator: {} });
  assert.equal(w.form, null);
  assert.equal(w.tools, 0);
  assert.deepEqual(registerWebMcp(api).form, null);
  w.unregister();
  console.log('ok without WebMCP nothing is registered');
}
