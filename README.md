# ezygrid

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![GitHub](https://img.shields.io/badge/GitHub-bookklik--technologies%2Fezygrid-blue.svg)](https://github.com/bookklik-technologies/ezygrid)

Framework-agnostic JavaScript/TypeScript spreadsheet and data-grid library by
[Bookklik Technologies](https://github.com/bookklik-technologies).

![Ezygrid preview](ezygrid-preview.png)

## Features

- Spreadsheet and data-grid engine with a workbook/worksheet facade
- Excel-compatible formula engine — lexer/parser/AST, dependency graph, function library
- Sparse document model with stable IDs, A1 utilities and a typed operation format
- Rendering, selection, editing and history
- Declarative (`data-ezg-editor`), programmatic and script-tag initialization
- Extensible: plugins with dependencies and runtime `use()`, a command registry, custom formula functions, cell editors, validation and theming tokens
- Zero runtime dependencies; ESM, CommonJS and UMD bundles with bundled TypeScript declarations
- Local workspace integrations for Angular, React, Vue and a web component (the npm root package is framework-neutral)

## Documentation

Full guides and API reference: <https://bookklik-technologies.github.io/ezygrid/>

- [Development skills](docs/guide/development-skills.md) — seven repository skills for AI-assisted workbook, formula, data-rule, visualization, file, plugin and UI development

## Quick start

### Declarative (script tag)

```html
<div data-ezg-editor style="height: 460px"></div>
<script src="https://unpkg.com/@bookklik/ezygrid/dist/ezygrid.umd.js"></script>
```

The UMD bundle mounts every `[data-ezg-editor]` host automatically and
exposes the `Ezygrid` global for programmatic use — no bundler required.
Pin a version (`@bookklik/ezygrid@0.1.7`) in production.

### npm / ESM

```bash
npm install @bookklik/ezygrid
```

```js
import { Ezygrid } from '@bookklik/ezygrid';

const editor = new Ezygrid({ target: '#editor' });
```

Optional official themes ship as CSS files:

```js
import '@bookklik/ezygrid/themes/default.css';
```

For script-tag deployments without a bundler you can also host the classic
loader (`dist/browser/`) from your static assets; it fetches its dependency
files relative to itself and enables declarative startup automatically.

### TypeScript

Type declarations are bundled with the package (`dist/index.d.ts`) — no
additional `@types` install is needed.

For declarative startup with a bundler, import `@bookklik/ezygrid/auto`.

See [Getting started](docs/getting-started.md) for configuration, lifecycle,
and dynamic hosts.

## Extending

```js
import { Ezygrid, definePlugin, formulaRegistry } from '@bookklik/ezygrid';

const audit = definePlugin({
  name: 'acme.audit',
  version: '1.0.0',
  setup(ctx) {
    const offFormula = formulaRegistry.register({ name: 'ACME.TAX', evaluate: ([n]) => Number(n) * 0.08 });
    const offCommand = ctx.commands?.register({
      id: 'acme.stamp',
      title: 'Stamp date',
      shortcut: 'Mod+Shift+D',
      execute: ({ worksheet, selection }) => {
        const { row, column } = selection.state.active;
        worksheet.setValue(row, column, new Date().toISOString().slice(0, 10));
      },
    });
    const offOps = ctx.workbook.onOperation((op) => console.debug(op.type));
    return () => { offOps(); offCommand?.(); offFormula(); };
  },
});

const editor = new Ezygrid({ target: '#editor', extensions: [audit] });
// or later: const remove = editor.use(audit);
```

See the [plugin guide](docs/guide/plugins.md) for dependencies, lifecycle and every
extension point.

## Examples

Runnable demos in the [examples folder](examples/README.md) — served via any
static server (e.g. WAMP: `http://localhost/ezygrid/examples/`).

## Development

```sh
pnpm install
pnpm dev         # serve examples on http://localhost:5173 with rebuild + live reload
pnpm build       # workspace packages + root dist bundles
pnpm typecheck
pnpm lint
pnpm test        # vitest across all packages
pnpm check:pack  # verify publishable tarballs
```

## Status

v0.1.x — the public API is stabilizing; semver guarantees apply from 1.0.
Release notes live in [CHANGELOG.md](CHANGELOG.md).

## License

MIT
