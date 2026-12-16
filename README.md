# Minoarc library

The shared browser code that every Minoarc page on minoarc.com uses the same
way: [Voices](https://github.com/minoarc/voices), [Pixels](https://github.com/minoarc/pixels)
and the studio to come. Code goes here once two or more of those repositories
need it; until then it stays in the repository that uses it.

**Live:** https://minoarc.com/library/

## The project

A Node project with no dependencies (Node 24.22.1 or later):

| Path | What it is |
| --- | --- |
| `src/minoarc-store.js` | the shared IndexedDB `minoarc` (projects and their files), as `globalThis.MinoarcStore` |
| `src/deflate.mjs` | deflate decompression and compression with the zlib and gzip wrappers, for PNG pictures and `.vgz` logs, as an ES module (`inflate`, `zlibInflate`, `gunzip`, `deflate`, `zlibDeflate`, `adler32`, …) |
| `src/png.mjs` | PNG pictures: reads every PNG (all colour types and bit depths, all row filters, interlaced, tRNS) and writes RGBA or palette PNGs, as an ES module that needs `chunks.mjs` and `deflate.mjs` beside it (`decodePng`, `encodePng`, `isPng`, `PNG_SIGNATURE`) |
| `src/webmcp.mjs` | offers an app's tool table to AI agents in the browser through WebMCP (each of its three forms so far), and turns a tool's result into MCP content, as an ES module with no browser globals, so the Node MCP servers use it too (`registerWebMcp`, `mcpContent`) |
| `src/minoarc-picker.js` | the project picker a page shows when its address names no project: the projects in this browser to pick from, or a new one, as `globalThis.MinoarcPicker` |
| `src/minoarc-files.js` | files on the person's disk, for the browser only: save through the save dialog (over the file opened, else a download, also when the dialog may not be used here), open through the open dialog (else the page's file input), and files dropped on the page, as `globalThis.MinoarcFiles` (`save`, `open`, `download`, `onDrop`) |
| `src/chunks.mjs` | the Minoarc chunk container that `.rsng` and `.rgfx` share, CRC-32 and UTF-8 text helpers, as an ES module (`readChunks`, `writeChunks`, `crc32`, `FormatError`, …) |
| `src/base64.mjs` | bytes to base64 and back, also from a data URL, the same in the browser and in Node, as an ES module (`bytesToBase64`, `base64ToBytes`) |
| `src/kinds.mjs` | the kinds of file a project holds (songs, graphics), which app edits each, and the addresses that open a file in its app, as an ES module with no browser API (`KINDS`, `kindOfFileName`, `fileAddress`, `readAddress`, `appUrl`) |
| `src/text.mjs` | small text helpers, as an ES module with no browser API: HTML escaping, counted nouns, file sizes and dates (`escapeHtml`, `plural`, `formatSize`, `formatDate`, `formatAgo`) |
| `src/minoarc-theme.css` | the shared look: the palette in dark and light, the page frame, header and logo, buttons (green adds, blue edits, red deletes), side panels, headings, dialogs and the footer; a page inlines it before its own CSS |
| `src/zip.js` | plain `.zip` writing and reading with the browser's own `CompressionStream`, as `globalThis.MinoarcZip`; used for `.rprj` project files |
| `docs/projects.md` | the browser projects contract the store follows |
| `page/index.html` | the page at minoarc.com/library/: the file list with sizes and checksums |
| `scripts/build.mjs` | builds `dist/`: every `src/` file (`.js`, `.mjs`, `.css`) copied unchanged, `index.html` and `files.json` |
| `scripts/serve.mjs` | serves `dist/` on `127.0.0.1` |
| `test/` | the tests, run by CI on every push and pull request |

Each `.js` file in `src/` is a classic script that sets one global, so a page can
inline it at build time or load it with a plain `<script>` tag, and Node can
import it once for its side effect. Each `.mjs` file is an ES module, for code
that Node tools such as the converters import as well as the page builds.

## Using a file

The copy in this repository is the one that is edited. A Minoarc repository
either loads the published file:

```html
<script src="https://minoarc.com/library/zip.js"></script>
```

or keeps a copy that must match the published one byte for byte. The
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
