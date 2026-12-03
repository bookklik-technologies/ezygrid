// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { CommandRegistry, Ezygrid, PluginManager, Workbook, definePlugin, type EzygridPlugin } from '../src/index.js';
import * as published from '../src/bundle.js';

function recorder(log: string[]) {
  return (name: string, dependencies?: string[]): EzygridPlugin =>
    definePlugin({
      name,
      version: '1.0.0',
      dependencies,
      setup: () => {
        log.push(`+${name}`);
        return () => log.push(`-${name}`);
      },
    });
}

const editors: Ezygrid[] = [];
function mount(options: Omit<ConstructorParameters<typeof Ezygrid>[0], 'target'> = {}): Ezygrid {
  const target = document.createElement('div');
  document.body.appendChild(target);
  const editor = new Ezygrid({ target, renderer: { mode: 'grid' }, ...options });
  editors.push(editor);
  return editor;
}

afterEach(() => {
  for (const editor of editors.splice(0)) editor.destroy();
  document.body.replaceChildren();
});

describe('PluginManager', () => {
  it('rejects duplicate names, missing and circular dependencies', () => {
    const plugin = recorder([]);
    expect(() => new PluginManager([plugin('a'), plugin('a')])).toThrow(/already registered/);
    expect(() => new PluginManager([plugin('b', ['missing'])])).toThrow(/depends on "missing"/);
    expect(() => new PluginManager([plugin('x', ['y']), plugin('y', ['x'])])).toThrow(/circular/);
    expect(() => new PluginManager([{ name: '', version: '1', setup() {} }])).toThrow(/non-empty/);
  });

  it('sets up in dependency order and disposes in reverse', () => {
    const log: string[] = [];
    const plugin = recorder(log);
    const manager = new PluginManager([plugin('child', ['base']), plugin('base')]);
    expect(manager.names).toEqual(['base', 'child']);
    const workbook = new Workbook();
    const detach = manager.attach({ workbook, worksheet: workbook.activeWorksheet });
    detach();
    expect(log).toEqual(['+base', '+child', '-child', '-base']);
  });

  it('adds and removes plugins at runtime across live attachments', () => {
    const log: string[] = [];
    const plugin = recorder(log);
    const manager = new PluginManager([plugin('base')]);
    const workbook = new Workbook();
    manager.attach({ workbook, worksheet: workbook.activeWorksheet });
    const remove = manager.use(plugin('late', ['base']));
    expect(manager.has('late')).toBe(true);
    expect(() => manager.remove('base')).toThrow(/depends on it/);
    remove();
    expect(manager.has('late')).toBe(false);
    expect(log).toEqual(['+base', '+late', '-late']);
    manager.destroy();
    expect(log.at(-1)).toBe('-base');
  });

  it('rolls back a runtime plugin whose setup throws', () => {
    const manager = new PluginManager();
    const workbook = new Workbook();
    manager.attach({ workbook, worksheet: workbook.activeWorksheet });
    expect(() =>
      manager.use({ name: 'boom', version: '1', setup() { throw new Error('nope'); } }),
    ).toThrow(/"boom" failed during setup: nope/);
    expect(manager.has('boom')).toBe(false);
  });
});

describe('CommandRegistry', () => {
  it('register returns a disposer that restores the replaced command', () => {
    const registry = new CommandRegistry();
    registry.register({ id: 'x', title: 'Original', execute() {} });
    const dispose = registry.register({ id: 'x', title: 'Override', execute() {} });
    expect(registry.get('x')?.title).toBe('Override');
    dispose();
    expect(registry.get('x')?.title).toBe('Original');
    expect(registry.unregister('x')).toBe(true);
    expect(registry.has('x')).toBe(false);
  });

  it('matches Alt shortcuts and does not fire Mod shortcuts for Ctrl+Alt', () => {
    const registry = new CommandRegistry();
    registry.register({ id: 'undo', title: 'Undo', shortcut: 'Mod+Z', execute() {} });
    registry.register({ id: 'alt', title: 'Alt', shortcut: 'Alt+K', execute() {} });
    expect(registry.matchShortcut(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }))?.id).toBe('undo');
    expect(registry.matchShortcut(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true, altKey: true }))).toBeUndefined();
    expect(registry.matchShortcut(new KeyboardEvent('keydown', { key: 'k', altKey: true }))?.id).toBe('alt');
  });
});

describe('Ezygrid plugin API', () => {
  it('registers plugins at runtime and exposes their names', () => {
    const log: string[] = [];
    const plugin = recorder(log);
    const editor = mount({ extensions: [plugin('base')] });
    const remove = editor.use(plugin('extra'));
    expect(editor.plugins).toEqual(['base', 'extra']);
    remove();
    expect(editor.plugins).toEqual(['base']);
    expect(editor.removePlugin('missing')).toBe(false);
    editor.destroy();
    expect(editor.isDestroyed).toBe(true);
    expect(() => editor.use(plugin('late'))).toThrow(/destroyed/);
    expect(log).toEqual(['+base', '+extra', '-extra', '-base']);
  });

  it('runs plugin commands through renderer.executeCommand', () => {
    const editor = mount({
      worksheets: [{ data: [['quiet']] }],
      extensions: [
        definePlugin({
          name: 'shout',
          version: '1.0.0',
          setup: (ctx) =>
            ctx.commands?.register({
              id: 'shout.upper',
              title: 'Upper',
              execute: ({ worksheet, selection }) => {
                const { row, column } = selection.state.active;
                worksheet.setValue(row, column, String(worksheet.getValue(row, column)).toUpperCase());
              },
            }),
        }),
      ],
    });
    expect(editor.renderer.executeCommand('shout.upper')).toBe(true);
    expect(editor.workbook.activeWorksheet.getValue(0, 0)).toBe('QUIET');
    editor.removePlugin('shout');
    expect(editor.renderer.commands.has('shout.upper')).toBe(false);
    expect(editor.renderer.executeCommand('shout.upper')).toBe(false);
  });

  it('exposes version and the formula registry statically', () => {
    expect(Ezygrid.version).toBe(published.VERSION);
    expect(Ezygrid.formulas).toBe(published.formulaRegistry);
  });
});

describe('Published entry', () => {
  it('re-exports formula, CSV, XLSX and A1 helpers', () => {
    for (const name of [
      'formulaRegistry', 'FormulaError', 'parseCsv', 'stringifyCsv', 'workbookToXlsx', 'workbookFromXlsx',
      'toA1', 'fromA1', 'parseRange', 'definePlugin', 'Ezygrid', 'createGrid',
    ]) {
      expect(published, name).toHaveProperty(name);
    }
    expect(published.toA1(2, 27)).toBe('AB3');
  });
});
