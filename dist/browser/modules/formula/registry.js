document.currentScript.__ezygridRegister("formula/registry", function(require, module, exports) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.formulaRegistry = exports.FUNCTION_CATEGORIES = void 0;
const functions_js_1 = require("./functions.js");
/** Category map for the built-in library (drives suggestions). */
exports.FUNCTION_CATEGORIES = {
    SUM: 'Math', AVERAGE: 'Statistical', MIN: 'Statistical', MAX: 'Statistical',
    COUNT: 'Statistical', COUNTA: 'Statistical', COUNTBLANK: 'Statistical',
    IF: 'Logical', IFS: 'Logical', AND: 'Logical', OR: 'Logical', XOR: 'Logical',
    NOT: 'Logical', SWITCH: 'Logical', TRUE: 'Logical', FALSE: 'Logical', IFERROR: 'Logical', IFNA: 'Logical',
    ROUND: 'Math', ROUNDUP: 'Math', ROUNDDOWN: 'Math', ABS: 'Math', MOD: 'Math',
    POWER: 'Math', SQRT: 'Math', INT: 'Math', TRUNC: 'Math', SIGN: 'Math', EXP: 'Math',
    LN: 'Math', LOG: 'Math', LOG10: 'Math', CEILING: 'Math', FLOOR: 'Math', PI: 'Math',
    DEGREES: 'Math', RADIANS: 'Math', SIN: 'Math', COS: 'Math', TAN: 'Math', ASIN: 'Math',
    ACOS: 'Math', ATAN: 'Math', ATAN2: 'Math', RAND: 'Math', RANDBETWEEN: 'Math',
    SUMSQ: 'Math', PRODUCT: 'Math', SUMPRODUCT: 'Math',
    MEDIAN: 'Statistical', MODE: 'Statistical', STDEV: 'Statistical', STDEVP: 'Statistical',
    VAR: 'Statistical', VARP: 'Statistical', LARGE: 'Statistical', SMALL: 'Statistical', RANK: 'Statistical',
    CONCAT: 'Text', CONCATENATE: 'Text', TEXTJOIN: 'Text', LEFT: 'Text', RIGHT: 'Text', MID: 'Text',
    LEN: 'Text', TRIM: 'Text', UPPER: 'Text', LOWER: 'Text', PROPER: 'Text', FIND: 'Text',
    SEARCH: 'Text', SUBSTITUTE: 'Text', REPLACE: 'Text', REPT: 'Text', EXACT: 'Text',
    VALUE: 'Text', CHAR: 'Text', CODE: 'Text',
    TODAY: 'Date', NOW: 'Date', DATE: 'Date', YEAR: 'Date', MONTH: 'Date', DAY: 'Date',
    HOUR: 'Date', MINUTE: 'Date', SECOND: 'Date', TIME: 'Date', WEEKDAY: 'Date',
    WEEKNUM: 'Date', EDATE: 'Date', EOMONTH: 'Date', DAYS: 'Date',
    VLOOKUP: 'Lookup', HLOOKUP: 'Lookup', INDEX: 'Lookup', MATCH: 'Lookup',
    XLOOKUP: 'Lookup', XMATCH: 'Lookup', CHOOSE: 'Lookup', ROWS: 'Lookup', COLUMNS: 'Lookup',
    COUNTIF: 'Statistical', COUNTIFS: 'Statistical', SUMIF: 'Math', SUMIFS: 'Math', AVERAGEIF: 'Statistical',
    ISBLANK: 'Information', ISNUMBER: 'Information', ISTEXT: 'Information', ISERROR: 'Information',
    ISNA: 'Information', ISERR: 'Information', NA: 'Information', N: 'Information',
    FILTER: 'Dynamic array', SORT: 'Dynamic array', SORTBY: 'Dynamic array', UNIQUE: 'Dynamic array',
    SEQUENCE: 'Dynamic array', TRANSPOSE: 'Dynamic array', LET: 'Logical',
    PMT: 'Financial', FV: 'Financial', PV: 'Financial', NPV: 'Financial',
};
const metadata = new Map();
/** Currently registered custom implementations, keyed by upper-case name. */
const customs = new Map();
for (const [name, category] of Object.entries(exports.FUNCTION_CATEGORIES)) {
    metadata.set(name, { name, category });
}
const FUNCTION_NAME = /^[A-Z_][A-Z0-9_.]*$/;
/** Built-ins displaced by custom registrations, restored on unregister. */
const shadowed = new Map();
/**
 * Public formula registry (§14.7): custom function registration plus the
 * suggestion API used by the formula bar autocomplete. Registration is
 * global to the page: every workbook evaluates against the same registry.
 */
exports.formulaRegistry = {
    /**
     * Register a custom function (or override a built-in). Returns a function
     * that unregisters it. Formulas already in a workbook pick the function up
     * on their next recalculation.
     */
    register(def) {
        if (!def || typeof def.name !== 'string') {
            throw new TypeError('Ezygrid: a formula function requires a "name".');
        }
        const name = def.name.trim().toUpperCase();
        if (!FUNCTION_NAME.test(name)) {
            throw new TypeError(`Ezygrid: invalid formula function name "${def.name}". Use letters, digits, "_" and "."; start with a letter or "_".`);
        }
        if (typeof def.evaluate !== 'function') {
            throw new TypeError(`Ezygrid: formula function "${name}" requires an evaluate() function.`);
        }
        const existing = functions_js_1.FUNCTIONS[name];
        if (existing && !shadowed.has(name) && !customs.has(name)) {
            shadowed.set(name, { impl: existing, meta: metadata.get(name) });
        }
        functions_js_1.FUNCTIONS[name] = def.evaluate;
        customs.set(name, def.evaluate);
        metadata.set(name, {
            name,
            category: def.category ?? 'Custom',
            description: def.description,
            signature: def.signature,
            volatile: def.volatile,
        });
        const evaluate = def.evaluate;
        return () => {
            if (customs.get(name) === evaluate)
                exports.formulaRegistry.unregister(name);
        };
    },
    /**
     * Remove a custom function. A built-in it overrode is restored; built-ins
     * that were never overridden are removed.
     */
    unregister(name) {
        const key = name.toUpperCase();
        customs.delete(key);
        const original = shadowed.get(key);
        if (original) {
            shadowed.delete(key);
            functions_js_1.FUNCTIONS[key] = original.impl;
            if (original.meta)
                metadata.set(key, original.meta);
            else
                metadata.delete(key);
            return;
        }
        delete functions_js_1.FUNCTIONS[key];
        metadata.delete(key);
    },
    /** True when a function (built-in or custom) with this name is registered. */
    has(name) {
        return typeof functions_js_1.FUNCTIONS[name.toUpperCase()] === 'function';
    },
    get(name) {
        return metadata.get(name.toUpperCase());
    },
    all() {
        return [...metadata.values()];
    },
    /** Autocomplete suggestions for a partial function name (§14.7). */
    suggest(prefix, limit = 10) {
        const key = prefix.toUpperCase();
        if (key === '')
            return [];
        const starts = [];
        const contains = [];
        for (const meta of metadata.values()) {
            if (meta.name.startsWith(key))
                starts.push(meta);
            else if (meta.name.includes(key))
                contains.push(meta);
        }
        return [...starts, ...contains].slice(0, limit);
    },
};

});
