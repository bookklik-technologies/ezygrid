import type { Workbook, Worksheet } from './workbook.js';
import type { CommandRegistry } from './commands.js';
import type { GridRenderer } from './renderer.js';

/** Context handed to plugins (§44.3): public surfaces only, no internals. */
export interface PluginContext {
  workbook: Workbook;
  worksheet: Worksheet;
  /** Renderer command registry (available once a renderer attaches). */
  commands?: CommandRegistry;
  /** The renderer that triggered setup, when run from the grid. */
  renderer?: GridRenderer;
}

/** Cleanup returned from {@link EzygridPlugin.setup}. */
export type PluginDisposer = () => void;

export interface EzygridPlugin {
  /** Unique plugin name. Registering two plugins with one name throws. */
  name: string;
  version: string;
  /**
   * Names of plugins that must be set up before this one. Missing or
   * circular dependencies throw when the plugin is registered or run.
   */
  dependencies?: readonly string[];
  setup(ctx: PluginContext): void | PluginDisposer;
}

/** Identity helper giving plugin authors a typed authoring surface (§44). */
export function definePlugin<T extends EzygridPlugin>(plugin: T): T {
  return plugin;
}

function safely(disposer: PluginDisposer): void {
  try {
    disposer();
  } catch {
    // plugin disposal errors are non-fatal
  }
}

function validatePlugin(plugin: EzygridPlugin): void {
  if (!plugin || typeof plugin !== 'object') {
    throw new TypeError('Ezygrid: a plugin must be an object created with definePlugin().');
  }
  if (typeof plugin.name !== 'string' || plugin.name.trim() === '') {
    throw new TypeError('Ezygrid: a plugin requires a non-empty "name".');
  }
  if (typeof plugin.setup !== 'function') {
    throw new TypeError(`Ezygrid: plugin "${plugin.name}" requires a setup() function.`);
  }
}

/** Order plugins so dependencies set up first; throws on missing or cyclic dependencies. */
function orderByDependencies(plugins: readonly EzygridPlugin[]): EzygridPlugin[] {
  const byName = new Map(plugins.map((plugin) => [plugin.name, plugin]));
  const ordered: EzygridPlugin[] = [];
  const state = new Map<string, 'visiting' | 'done'>();
  const visit = (plugin: EzygridPlugin, path: string[]): void => {
    const current = state.get(plugin.name);
    if (current === 'done') return;
    if (current === 'visiting') {
      throw new Error(`Ezygrid: circular plugin dependency: ${[...path, plugin.name].join(' -> ')}.`);
    }
    state.set(plugin.name, 'visiting');
    for (const dependency of plugin.dependencies ?? []) {
      const required = byName.get(dependency);
      if (!required) {
        throw new Error(`Ezygrid: plugin "${plugin.name}" depends on "${dependency}", which is not registered.`);
      }
      visit(required, [...path, plugin.name]);
    }
    state.set(plugin.name, 'done');
    ordered.push(plugin);
  };
  for (const plugin of plugins) visit(plugin, []);
  return ordered;
}

interface Attachment {
  context: PluginContext;
  /** Disposers keyed by plugin name, in setup order. */
  disposers: Map<string, PluginDisposer | undefined>;
}

/**
 * Owns a workbook's plugins. Each renderer attachment runs every plugin's
 * setup once; plugins added later with {@link use} join live attachments
 * immediately, and {@link remove} disposes them everywhere.
 */
export class PluginManager {
  private plugins: EzygridPlugin[] = [];
  private attachments: Attachment[] = [];

  constructor(plugins: readonly EzygridPlugin[] = []) {
    for (const plugin of plugins) this.register(plugin);
    // Validate the dependency graph eagerly so misconfiguration fails at construction.
    this.plugins = orderByDependencies(this.plugins);
  }

  /** Registered plugin names, in setup order. */
  get names(): string[] {
    return this.plugins.map((p) => p.name);
  }

  has(name: string): boolean {
    return this.plugins.some((plugin) => plugin.name === name);
  }

  get(name: string): EzygridPlugin | undefined {
    return this.plugins.find((plugin) => plugin.name === name);
  }

  /** Registered plugins, in setup order. */
  list(): EzygridPlugin[] {
    return [...this.plugins];
  }

  private register(plugin: EzygridPlugin): void {
    validatePlugin(plugin);
    if (this.has(plugin.name)) {
      throw new Error(`Ezygrid: a plugin named "${plugin.name}" is already registered.`);
    }
    this.plugins.push(plugin);
  }

  /**
   * Register a plugin at runtime. It is set up immediately against every
   * live attachment (mounted renderer). Returns a function that removes it.
   */
  use(plugin: EzygridPlugin): () => void {
    this.register(plugin);
    try {
      this.plugins = orderByDependencies(this.plugins);
    } catch (error) {
      this.plugins = this.plugins.filter((candidate) => candidate !== plugin);
      throw error;
    }
    const setUp: Attachment[] = [];
    try {
      for (const attachment of this.attachments) {
        attachment.disposers.set(plugin.name, this.setupOne(plugin, attachment.context));
        setUp.push(attachment);
      }
    } catch (error) {
      for (const attachment of setUp) {
        const disposer = attachment.disposers.get(plugin.name);
        attachment.disposers.delete(plugin.name);
        if (disposer) safely(disposer);
      }
      this.plugins = this.plugins.filter((candidate) => candidate !== plugin);
      throw error;
    }
    return () => {
      if (this.get(plugin.name) === plugin) this.remove(plugin.name);
    };
  }

  /**
   * Dispose a plugin in every live attachment and unregister it. Throws
   * when another registered plugin depends on it. Returns false when no
   * plugin has that name.
   */
  remove(name: string): boolean {
    if (!this.has(name)) return false;
    const dependent = this.plugins.find((plugin) => plugin.dependencies?.includes(name));
    if (dependent) {
      throw new Error(`Ezygrid: cannot remove plugin "${name}"; "${dependent.name}" depends on it.`);
    }
    for (const attachment of this.attachments) {
      const disposer = attachment.disposers.get(name);
      attachment.disposers.delete(name);
      if (disposer) safely(disposer);
    }
    this.plugins = this.plugins.filter((plugin) => plugin.name !== name);
    return true;
  }

  private setupOne(plugin: EzygridPlugin, context: PluginContext): PluginDisposer | undefined {
    let result: void | PluginDisposer;
    try {
      result = plugin.setup(context);
    } catch (error) {
      throw new Error(`Ezygrid: plugin "${plugin.name}" failed during setup: ${(error as Error)?.message ?? String(error)}`, {
        cause: error,
      });
    }
    return typeof result === 'function' ? result : undefined;
  }

  private runAll(context: PluginContext): Map<string, PluginDisposer | undefined> {
    const disposers = new Map<string, PluginDisposer | undefined>();
    for (const plugin of this.plugins) {
      try {
        disposers.set(plugin.name, this.setupOne(plugin, context));
      } catch (error) {
        disposeAll(disposers);
        throw error;
      }
    }
    return disposers;
  }

  /**
   * Run all plugin setups once and return a disposer for that run. Prefer
   * {@link attach}, which also lets runtime-added plugins join the run.
   * If a plugin fails mid-run, already-set-up plugins are disposed first.
   */
  run(context: PluginContext): () => void {
    const disposers = this.runAll(context);
    return () => disposeAll(disposers);
  }

  /**
   * Run plugins for one renderer attachment and track it so workbook
   * teardown and runtime {@link use}/{@link remove} reach it. Returns the
   * attachment's own disposer (F17).
   */
  attach(context: PluginContext): () => void {
    const attachment: Attachment = { context, disposers: this.runAll(context) };
    this.attachments.push(attachment);
    return () => {
      const index = this.attachments.indexOf(attachment);
      if (index < 0) return;
      this.attachments.splice(index, 1);
      disposeAll(attachment.disposers);
    };
  }

  /** Dispose every live attachment (workbook-lifetime teardown, F17). */
  destroy(): void {
    const attachments = this.attachments.reverse();
    this.attachments = [];
    for (const attachment of attachments) disposeAll(attachment.disposers);
  }
}

/** Dispose in reverse setup order so dependents clean up before their dependencies. */
function disposeAll(disposers: Map<string, PluginDisposer | undefined>): void {
  const list = [...disposers.values()].reverse();
  disposers.clear();
  for (const disposer of list) if (disposer) safely(disposer);
}
