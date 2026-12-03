# Installation

Ezygrid is published on npm as a single, dependency-free package: `@bookklik/ezygrid`. It ships ESM, CommonJS and a script-tag (UMD) bundle, bundled TypeScript declarations, and the official themes.

::: tip Next step
Once installed, follow the [Getting started walkthrough](/getting-started) for the fastest path to a working grid.
:::

## Installing packages into your project

```bash
npm install @bookklik/ezygrid
# or: pnpm add @bookklik/ezygrid / yarn add @bookklik/ezygrid
```

```ts
import { Ezygrid } from '@bookklik/ezygrid';
import '@bookklik/ezygrid/themes/default.css';

const editor = new Ezygrid({ target: '#editor' });
```

Without a bundler, load the UMD bundle from a CDN or your own static assets. It exposes the `Ezygrid` global and mounts every `[data-ezg-editor]` host automatically:

```html
<div data-ezg-editor style="height: 460px"></div>
<script src="https://unpkg.com/@bookklik/ezygrid/dist/ezygrid.umd.js"></script>
```

Pin an exact version (`@bookklik/ezygrid@0.1.7`) in production CDN URLs.

## Package entry points {#core-packages}

| Import | Purpose |
| --- | --- |
| `@bookklik/ezygrid` | Everything: `Ezygrid`, `createGrid`, `Workbook`, renderer, services, plugins, `formulaRegistry`, CSV/XLSX helpers, A1 utilities. No side effects. |
| `@bookklik/ezygrid/auto` | Same `Ezygrid` class, plus declarative startup scanning for `[data-ezg-editor]` |
| `@bookklik/ezygrid/browser` | Classic multi-file browser loader and typings for its global (see [Standalone browser script](/integrations/browser)) |
| `@bookklik/ezygrid/themes/default.css` | Light theme (CSS variables) |
| `@bookklik/ezygrid/themes/dark.css` | Dark theme (CSS variables) |
| `dist/ezygrid.umd.js` | Script-tag bundle exposing the `Ezygrid` global with auto-mount |

The package is marked side-effect free apart from the CSS, the UMD bundle and the `auto` entry, so bundlers tree-shake unused services.

## Themes

```ts
import '@bookklik/ezygrid/themes/default.css'; // or '@bookklik/ezygrid/themes/dark.css'
```

## From the repository

Ezygrid is developed as a pnpm workspace monorepo. Node **>= 20** and pnpm **11** are recommended.

```bash
git clone https://github.com/bookklik-technologies/ezygrid.git
cd ezygrid
pnpm install
pnpm build
```

`pnpm build` compiles every workspace package into `packages/*/dist` and then writes the publishable root bundle to `dist/`.

The `@ezygrid/*` packages are the workspace sources behind the npm bundle:

| Workspace package | Contents |
| --- | --- |
| `@ezygrid/core` | Workbook/worksheet facade, renderer, services, plugins |
| `@ezygrid/model` | Coordinates, sparse store, operations |
| `@ezygrid/formula` | Formula engine, function registry, calc worker entry (`worker-main`) |
| `@ezygrid/csv` | CSV parse/stringify |
| `@ezygrid/xlsx` | XLSX import/export |
| `@ezygrid/react`, `@ezygrid/vue`, `@ezygrid/angular`, `@ezygrid/web-component` | Framework wrappers |

They are not published to npm. The framework wrappers can be linked from a built checkout; see each integration guide.

## Development workflow

```bash
pnpm dev         # examples on http://localhost:5173 with rebuild + live reload (PORT to override)
pnpm build       # workspace packages + root dist bundles
pnpm typecheck   # tsc --build
pnpm lint        # eslint
pnpm test        # vitest run (unit + DOM tests)
pnpm check:pack  # verify publishable tarballs and the version constant
```

TypeScript configuration is strict (`ES2022` target, `noUncheckedIndexedAccess`).

## Platform requirements

XLSX import inflates real Excel archives with the **Compression Streams API** (`deflate-raw`). Supported runtimes: Chrome/Edge ≥ 80, Safari ≥ 16.4, Firefox ≥ 113, Node ≥ 18. On older runtimes `workbookFromXlsx` throws a descriptive error instead of crashing; CSV and JSON import/export have no such floor.
