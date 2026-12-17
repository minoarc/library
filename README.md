# Minoarc library

The shared browser code that every Minoarc page on minoarc.com uses the same
way: [Voices](https://github.com/minoarc/voices), [Pixels](https://github.com/minoarc/pixels)
and the studio to come. Code goes here once two or more of those repositories
need it; until then it stays in the repository that uses it.

**Live:** https://minoarc.com/library/

## Three parts: core, browser and node

The source is split by where it can run:

- `src/core/` holds plain ES modules with no browser API: no DOM, no
  `window`, `navigator`, IndexedDB, file dialogs or `CompressionStream`. They run
  the same in a page and in Node, so the local MCP servers and the
  command-line tools use them too. They import only each other.
  `test/core.test.mjs` checks this: it looks for browser names in their code,
  and it loads and uses every module in a Node process with the browser
  globals removed.
- `src/browser/` holds what needs a browser: the store (IndexedDB), the
  project picker (the DOM), the file helpers (the save and open dialogs),
  zip (`CompressionStream`) and the shared style sheet. The classic scripts
  among them each set one global.
- `src/node/` holds what needs Node itself, such as the file system: the
  local MCP servers' root folder. Its modules import only Node's own modules
  (`fs`, `path`), so an app copies one on its own; `test/node.test.mjs`
  checks this.

New shared code goes into `core/` whenever it can do without the browser. A
browser-only helper goes into `browser/`, beside the core module it uses.
Both are published under the same paths, for example
https://minoarc.com/library/core/png.mjs and
https://minoarc.com/library/browser/minoarc-store.js.

## The project

A Node project with no dependencies (Node 24.22.1 or later):

| Path | What it is |
| --- | --- |
| `src/core/brand.mjs` | the Minoarc mark as markup: the header logo (`MINOARC_LOGO_SVG`), the favicon (`MINOARC_FAVICON`) and the header title with the app's name (`minoarcTitle`), for a build to put into a page |
| `src/core/chunks.mjs` | the Minoarc chunk container that `.rsng` and `.rgfx` share, CRC-32 and UTF-8 text helpers, as an ES module (`readChunks`, `writeChunks`, `crc32`, `FormatError`, …) |
| `src/core/cli.mjs` | a converter's command line: one input, `-o`/`--output`, `-h`/`--help` and named options as flags, text or a parsing function (`parseArgs`), with `positive` and the shared `TEXT_OPTIONS`; it throws, and the converter reports |
| `src/core/deflate.mjs` | deflate decompression and compression with the zlib and gzip wrappers, for PNG pictures and `.vgz` logs, as an ES module (`inflate`, `zlibInflate`, `gunzip`, `deflate`, `zlibDeflate`, `adler32`, …) |
| `src/core/png.mjs` | PNG pictures: reads every PNG (all colour types and bit depths, all row filters, interlaced, tRNS) and writes RGBA or palette PNGs, as an ES module that needs `chunks.mjs` and `deflate.mjs` beside it (`decodePng`, `encodePng`, `isPng`, `PNG_SIGNATURE`) |
| `src/core/base64.mjs` | bytes to base64 and back, also from a data URL, the same in the browser and in Node, as an ES module (`bytesToBase64`, `base64ToBytes`) |
| `src/core/kinds.mjs` | the kinds of file a project holds (songs, graphics), which app edits each, and the addresses that open a file in its app, as an ES module with no browser API (`KINDS`, `kindOfFileName`, `fileAddress`, `readAddress`, `appUrl`) |
| `src/core/text.mjs` | small text helpers, as an ES module with no browser API: HTML escaping, counted nouns, file sizes and dates (`escapeHtml`, `plural`, `formatSize`, `formatDate`, `formatAgo`) |
| `src/core/mcp.mjs` | the server side of MCP for a tool API: one JSON-RPC message in, the answer out (`makeMcpHandler`: initialize, ping, tools/list, tools/call), and the stdio transport over streams handed to it (`serveMcpLines`) |
| `src/core/tools.mjs` | an app's tool table as one API for the page, WebMCP and the MCP servers: schema builders, the input check (types, ranges, enums, lists, required and unknown fields, defaults, oneOf, with messages that name the field) and the call wrapper with its undo transaction (`schema`, `checkInput`, `makeToolApi`, `toolInfo`, `plainJson`) |
| `src/core/webmcp.mjs` | offers an app's tool table to AI agents in the browser through WebMCP (each of its three forms so far), and turns a tool's result into MCP content, as an ES module with no browser globals, so the Node MCP servers use it too (`registerWebMcp`, `mcpContent`) |
| `src/browser/minoarc-store.js` | the shared IndexedDB `minoarc` (projects and their files), as `globalThis.MinoarcStore` |
| `src/browser/minoarc-picker.js` | the project picker a page shows when its address names no project: the projects in this browser to pick from, or a new one, as `globalThis.MinoarcPicker` |
| `src/browser/minoarc-files.js` | files on the person's disk, for the browser only: save through the save dialog (over the file opened, else a download, also when the dialog may not be used here), open through the open dialog (else the page's file input), and files dropped on the page, as `globalThis.MinoarcFiles` (`save`, `open`, `download`, `onDrop`) |
| `src/browser/minoarc-page.js` | the dialogs every editor page has: the help dialog with its tabs (`helpDialog`) and "changed in another tab" (`elsewhereDialog`, which Escape does not close), and the "newer page changed the store" message, as `globalThis.MinoarcPage` |
| `src/browser/zip.js` | plain `.zip` writing and reading with the browser's own `CompressionStream`, as `globalThis.MinoarcZip`; used for `.rprj` project files |
| `src/browser/minoarc-theme.css` | the shared look: the palette in dark and light, the page frame, header and logo, buttons (green adds, blue edits, red deletes), side panels, headings, dialogs and the footer; a page inlines it before its own CSS |
| `src/node/root-files.mjs` | files for a local MCP server, kept inside one root folder: paths that leave it, also through a link, are refused, a tool may name the extensions it reads or writes, nothing is written through a link, and files above 64 MB are not read (`rootFiles`) |
| `src/node/build-tools.mjs` | the apps' shared build steps: their ES modules joined into one classic script (`bundle`), a shared module as a classic script setting one global (`moduleScript`), a page's placeholders filled with scripts, styles or markup (`fillPage`), and their `lib/` copies of this library compared and copied (`compareLibrary`, `copyLibrary`) |
| `src/node/serve.mjs` | serves a built page on 127.0.0.1 to try it over http (`serveDir`, or `node serve.mjs [dir] [port]`) |
| `docs/projects.md` | the browser projects contract the store follows |
| `page/index.html` | the page at minoarc.com/library/: the file list with sizes and checksums |
| `scripts/build.mjs` | builds `dist/`: every file of `src/core/` and `src/browser/` (`.js`, `.mjs`, `.css`) copied unchanged to `core/` and `browser/`, `index.html` and `files.json` |
| `scripts/serve.mjs` | serves `dist/` on `127.0.0.1` |
| `test/` | the tests, run by CI on every push and pull request |

Each `.js` file in `src/browser/` is a classic script that sets one global, so a
page can inline it at build time or load it with a plain `<script>` tag. Each
`.mjs` file in `src/core/` is an ES module, for code that Node tools such as the
converters and the MCP servers import as well as the page builds.

## Using a file

The copy in this repository is the one that is edited. A Minoarc repository
either loads the published file:

```html
<script src="https://minoarc.com/library/browser/zip.js"></script>
```

or keeps a copy that must match the published one byte for byte (the apps keep
theirs flat in their own `lib/`, copied by `npm run sync-library` from
`core/` and `browser/`). The
checksums are on the page and in https://minoarc.com/library/files.json.

## Commands

```sh
npm test           # the tests
npm run build      # dist/
npm run serve      # http://127.0.0.1:8000/
```

## Publishing

`.github/workflows/pages.yml` tests every push and pull request and publishes
`main` to GitHub Pages, served at https://minoarc.com/library/.

## Licence

GPL-3.0-only, see `LICENSE`.
