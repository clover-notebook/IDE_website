import { isSource, isCodeFile, isHeader } from "../language.ts";
import { includeFolders } from "../project/projectOptions.ts";
import { msg, t } from "../i18n/translate.ts";
import type { Doc } from "../model.ts";

// A map describes one snapshot. File and cell IDs survive moves, while symbol
// IDs are local to this snapshot. No editor views, syntax trees or coordinates
// on the canvas belong in the graph.
export type Site = {
  file: string;
  cell?: string;
  line: number;
  col: number;
  len: number;
  text: string;
};

export const symbolKinds = {
  Function: msg("Function"),
  Lambda: msg("Lambda"),
  Prototype: msg("Prototype"),
  Cell: msg("Cell"),
  Global: msg("Global"),
  Field: msg("Field"),
  Parameter: msg("Parameter"),
  Local: msg("Local"),
  Macro: msg("Macro"),
  External: msg("External"),
  Ambiguous: msg("Ambiguous"),
  Indirect: msg("Indirect"),
} as const;
export type SymbolKind = keyof typeof symbolKinds;

export type MapSymbol = {
  id: number;
  name: string;
  kind: SymbolKind;
  declaration: string;
  documentation?: string;
  site?: Site;
  steps?: Step[];
  // Parameters and locals live inside a function or code cell.
  owner?: number;
};

// Statements in source order. Depth represents nesting, never a run count.
export const stepKinds = {
  Declare: msg("Declare"),
  Test: msg("Test"),
  Loop: msg("Loop"),
  Case: msg("Case"),
  Else: msg("Else"),
  Return: msg("Return||statement"),
  Jump: msg("Jump"),
  Call: msg("Call"),
  Statement: msg("Statement"),
} as const;
export type Step = {
  kind: keyof typeof stepKinds;
  depth: number;
  site: Site;
};

// Keep source fragments separate from their descriptions. The worker has no
// language catalog, and a fragment may itself contain braces or separators.
export type ContextPart = { message: string; code?: string };
export const describeContext = (parts: ContextPart[]) =>
  parts
    .map(({ message, code }) => t(message, { code: code ?? "" }))
    .join(" · ");

export const referenceKinds = {
  Call: msg("Call"),
  "Indirect call": msg("Indirect call"),
  Use: msg("Use"),
  Write: msg("Write"),
  Update: msg("Update"),
  Address: msg("Address"),
  "Write element": msg("Write element"),
  "Update element": msg("Update element"),
  Capture: msg("Capture"),
} as const;
export type Reference = {
  from: number;
  to: number;
  kind: keyof typeof referenceKinds;
  site: Site;
  context: ContextPart[];
  // Named inputs for an unambiguous direct call. Keep the expressions as
  // written, including nested calls, without evaluating them.
  inputs?: { parameter: number; expression: string }[];
};

export type CodeGraph = {
  symbols: MapSymbol[];
  references: Reference[];
  warnings: string[];
};

export type MapSource = Doc & { folders?: string[] };

export const supportsBlocks = (name: string) =>
  isCodeFile(name) || /\.txt$/i.test(name);

export function canMap(doc?: Doc) {
  return !!doc && !doc.bytes && (!!doc.cells || supportsBlocks(doc.name));
}

export const isVariable = (symbol: MapSymbol) =>
  ["Global", "Field", "Parameter", "Local"].includes(symbol.kind);

export const isCall = (ref: Reference) =>
  ref.kind === "Call" || ref.kind === "Indirect call";

// Include the same translation units as Clover's project build, including
// mixed C and C++ programs. Headers still have to be reached by an include.
export const projectSource = (doc: Doc, other: Doc) =>
  doc.id !== other.id &&
  isCodeFile(doc.name) &&
  !other.bytes &&
  !other.cells &&
  isSource(other.name);

// Only pass source to the worker. A saved plot alone can be much larger than
// the entire program. Notebooks never link against other translation units.
export function mapSources(doc: Doc, files: Doc[], project: boolean) {
  const folders = includeFolders(files, doc.name);
  const sources = [
    doc,
    ...files.filter(
      (f) =>
        f.id !== doc.id &&
        !f.cells &&
        !f.bytes &&
        (isHeader(f.name) || (project && projectSource(doc, f))),
    ),
  ];
  return sources.map(({ id, name, source, cells, language }): MapSource => ({
    folders,
    language,
    id,
    name,
    source,
    cells: cells?.map(({ id, kind, source }) => ({
      id,
      kind,
      source: kind === "markdown" ? "" : source,
    })),
  }));
}
