/**
 * Entry point of the published `@bookklik/ezygrid` package.
 *
 * The npm package is a single self-contained bundle, so everything an
 * application or plugin author needs (the core API plus the formula
 * registry, CSV/XLSX helpers and A1 utilities from the internal workspace
 * packages) is re-exported from here. Nothing in this file has side effects.
 */
export * from './index.js';
export { VERSION } from './version.js';

// Formula engine: custom functions and the values they receive/return.
export {
  formulaRegistry,
  FormulaError,
  ERR,
  isMatrix,
  matrix,
  flatten,
  scalarOf,
  numbersOf,
  FUNCTION_CATEGORIES,
} from '@ezygrid/formula';
export type {
  FunctionDefinition,
  FunctionImpl,
  FunctionMeta,
  EvalContext,
  RuntimeValue,
  MatrixValue,
  FormulaErrorValue,
} from '@ezygrid/formula';

// CSV.
export { parseCsv, stringifyCsv, detectDelimiter } from '@ezygrid/csv';
export type { ParseCsvOptions, StringifyCsvOptions, CsvParseResult } from '@ezygrid/csv';

// XLSX import/export.
export { workbookToXlsx, workbookFromXlsx } from './xlsx/index.js';

// A1 addressing and the operation model.
export {
  toA1,
  fromA1,
  indexToColumn,
  columnToIndex,
  parseRange,
  rectToRange,
  rectContains,
  rectsIntersect,
} from '@ezygrid/model';
export type { Rect, Operation, OperationType } from '@ezygrid/model';
