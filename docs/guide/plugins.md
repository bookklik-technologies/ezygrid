# Plugins

Plugins are the extension surface for Ezygrid. A plugin is a plain object with a `name`, a `version` and a `setup()` function that receives **public contexts only**: the workbook, the active worksheet, the command registry and the renderer. Anything `setup()` registers should be undone by the disposer it returns.

```ts
import { definePlugin, formulaRegistry } from '@bookklik/ezygrid';

export const ratingPlugin = definePlugin({
  name: 'rating',
  version: '1.0.0',
  setup(ctx) {
    // 1. Commands: toolbar, menu and keyboard consumers share the registry.
    const removeCommand = ctx.commands?.register({
      id: 'rating.increment',
      title: 'Increment rating',
      shortcut: 'Mod+Shift+R',
      execute(commandCtx) {
        const { row, column } = commandCtx.selection.state.active;
        const current = Number(commandCtx.worksheet.getValue(row, column)) || 0;
        commandCtx.worksheet.setValue(row, column, Math.min(5, current + 1));
      },
    });

    // 2. Formula functions: usable as =STARS(B2) in any cell.
    const removeFormula = formulaRegistry.register({
      name: 'STARS',
      category: 'Rating',
      signature: 'STARS(rating)',
      evaluate: ([rating]) => '★'.repeat(Math.max(0, Math.min(5, Number(rating) || 0))),
    });

    // 3. Events: react to model changes.
    const stopListening = ctx.workbook.onOperation((op) => {
      if (op.type === 'cell.set') console.debug('rating changed', op.payload);
    });

    // 4. One disposer undoes everything above.
    return () => {
      stopListening();
      removeFormula();
      removeCommand?.();
    };
  },
});
```

## Registering

Pass plugins through the `extensions` option. They run once the renderer exists:

```ts
import { Ezygrid } from '@bookklik/ezygrid';

const editor = new Ezygrid({ target: '#editor', extensions: [ratingPlugin] });
editor.plugins; // ['rating']
```

Plugins can also be added and removed after mount. `use()` sets the plugin up immediately and returns a function that removes it:

```ts
const remove = editor.use(auditPlugin);
editor.removePlugin('audit'); // or remove()
```

With the lower-level API, pass the same `extensions` array to `createGrid(element, options)`.

Script-tag users without a bundler pass plain objects; `definePlugin` only adds typing:

```html
<script src="https://unpkg.com/@bookklik/ezygrid/dist/ezygrid.umd.js"></script>
<script>
  const editor = new Ezygrid({
    target: '#editor',
    extensions: [{ name: 'hello', version: '1.0.0', setup: (ctx) => ctx.worksheet.setValue(0, 0, 'Hello') }],
  });
  Ezygrid.formulas.register({ name: 'DOUBLE', evaluate: ([n]) => Number(n) * 2 });
</script>
```

## Dependencies

A plugin can require other plugins with `dependencies`. Ezygrid sets dependencies up first and disposes dependents first, whatever order you list them in:

```ts
const base = definePlugin({ name: 'acme.base', version: '1.0.0', setup() { /* ... */ } });
const reports = definePlugin({
  name: 'acme.reports',
  version: '1.0.0',
  dependencies: ['acme.base'],
  setup() { /* can rely on acme.base */ },
});

new Ezygrid({ target: '#editor', extensions: [reports, base] }); // base runs first
```

Registration fails fast with a descriptive error when:

- two plugins share a `name`,
- a dependency is not registered,
- dependencies form a cycle,
- you try to remove a plugin that another registered plugin depends on.

## Extension points

| Point | How |
| --- | --- |
| Commands | `ctx.commands.register({ id, title, shortcut?, execute(ctx) })` returns a disposer |
| Cell editors | `ctx.worksheet.setCellEditor(range, type, options)` |
| Formulas | `formulaRegistry.register({ name, evaluate, category })` returns a disposer |
| Validation | `ctx.worksheet.addValidation({ range, type, action, ... })` |
| Conditional formats | `ctx.worksheet.conditionalFormats.add({ range, type, style, priority })` |
| Charts/media | `ctx.worksheet.addChart(...)` / `addImage(...)` / `addShape(...)` |
| Events | `ctx.workbook.onOperation(...)` returns an unsubscribe function |
| Selection | `ctx.renderer?.selection.onChange(...)` returns an unsubscribe function |
| Theming | `buildThemeCss(tokens)`; see [Theming](/guide/theming) |

## Command registry

Commands are identified by `id`, carry titles and optional shortcuts (`"Mod+K"`, `"Mod+Shift+K"`, `"Alt+K"`; `Mod` is Ctrl on Windows/Linux and ⌘ on macOS), and can declare `isEnabled(ctx)`:

```ts
const dispose = ctx.commands.register({
  id: 'mylib.normalize',
  title: 'Normalize selected cells',
  shortcut: 'Mod+Shift+N',
  isEnabled: (commandCtx) => commandCtx.selection.state.ranges.length > 0,
  execute(commandCtx) { /* ... */ },
});

ctx.commands.all();                              // registered commands
ctx.commands.has('mylib.normalize');
ctx.renderer?.executeCommand('mylib.normalize'); // runs against the active sheet + selection
dispose();                                       // removes it, restoring any command it replaced
```

Registering an existing `id` replaces that command, which is how plugins override built-ins such as `clipboard.paste`. The disposer restores the original.

## Lifecycle

- Each renderer attachment runs every plugin's `setup()` once, in dependency order.
- Switching the active worksheet disposes and re-runs plugins, so `ctx.worksheet` always points at the visible sheet.
- `editor.use(plugin)` joins live attachments immediately; `editor.removePlugin(name)` disposes it everywhere.
- `editor.destroy()` disposes every plugin, dependents first.
- If `setup()` throws, plugins already set up in that run are disposed and the error names the failing plugin.

## Rules

- Plugins must not reach into internals; use the context they receive.
- Return a disposer from `setup()` that undoes every registration and listener.
- Prefix command ids and formula names with your plugin's namespace (`acme.export`, `ACME.TAX`) to avoid collisions.
- The formula registry is page-wide; registering a function affects every editor on the page.
- All public APIs are semver-guarded; breaking changes ship with migration notes in the changelog.

## Related API

- [Utilities → Plugins](/api/utilities#plugins) and [Commands](/api/utilities#commands)
- [Ezygrid](/api/ezygrid) (`use`, `removePlugin`, `plugins`)
- [Formulas → Custom functions](/guide/formulas#custom-functions)
