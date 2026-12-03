# Changelog

All notable changes to `@bookklik/ezygrid` are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project adheres to
[Semantic Versioning](https://semver.org/) (pre-1.0: minor versions may contain breaking changes,
always listed under **Changed**).

## [Unreleased]

## [0.1.7] - 2026-12-03

### Added

- The published package now exports the extension and data helpers that were previously only
  reachable inside the monorepo: `formulaRegistry`, `FormulaError`/`ERR`, matrix helpers,
  `parseCsv`/`stringifyCsv`/`detectDelimiter`, `workbookToXlsx`/`workbookFromXlsx`, the A1
  utilities (`toA1`, `fromA1`, `parseRange`, …) and the `VERSION` constant, with types.
- `@bookklik/ezygrid/auto` entry (ESM + CJS) for declarative `[data-ezg-editor]` startup. It
  shares the main bundle's instance registry.
- `Ezygrid#use(plugin)`, `Ezygrid#removePlugin(name)`, `Ezygrid#plugins` and
  `Ezygrid#isDestroyed` for runtime plugin management.
- `Ezygrid.version` and `Ezygrid.formulas` statics, also available on the script-tag global.
- Plugin `dependencies`: plugins set up in dependency order and dispose in reverse.
- `PluginManager#use`, `#remove`, `#has`, `#get` and `#list`.
- `CommandRegistry#unregister` and `#has`; `register()` returns a disposer that restores the
  command it replaced.
- `GridRenderer#executeCommand(id)` runs a command against the active sheet and selection.
- `formulaRegistry.register()` returns a disposer; `formulaRegistry.has(name)`.
- `sideEffects` metadata so bundlers can tree-shake the ESM bundle.
- `pnpm dev` serves the examples with automatic browser-loader rebuilds and live reload.
- `pnpm check:pack` verifies tarball contents and that the runtime version matches
  `package.json`.

### Changed

- Registering two plugins with the same `name` now throws instead of running both.
- Plugin setup errors are prefixed with `Ezygrid:` and carry the original error as `cause`.
- Command shortcuts now respect `Alt`: `"Mod+Z"` no longer fires for Ctrl+Alt+Z (AltGr
  combinations), and `"Alt+K"` style shortcuts are supported.
- `formulaRegistry.register()` validates function names (letters, digits, `_`, `.`) and
  `evaluate`.
- Documentation imports now use `@bookklik/ezygrid` throughout; the `@ezygrid/*` workspace
  packages are documented as sources, not install targets.

### Fixed

- Unregistering a custom formula that overrode a built-in (e.g. `SUM`) now restores the built-in
  instead of deleting it.

## [0.1.6] - 2026-10-27

- Custom select control for consistent dropdowns; object insertion, merged-selection, table
  panel and tools ribbon improvements; hardened formula recalculation, clipboard and import
  history.

[Unreleased]: https://github.com/bookklik-technologies/ezygrid/compare/v0.1.7...HEAD
[0.1.7]: https://github.com/bookklik-technologies/ezygrid/releases/tag/v0.1.7
[0.1.6]: https://github.com/bookklik-technologies/ezygrid/releases
