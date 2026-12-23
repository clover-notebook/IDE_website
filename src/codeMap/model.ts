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

export type SymbolKind =
  | "Function"
  | "Lambda"
  | "Prototype"
  | "Cell"
  | "Global"
  | "Field"
  | "Parameter"
  | "Local"
  | "Macro"
  | "External"
  | "Ambiguous"
  | "Indirect";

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
export type Step = {
  kind:
    | "Declare"
    | "Test"
    | "Loop"
    | "Case"
    | "Else"
    | "Return"
    | "Jump"
    | "Call"
    | "Statement";
  depth: number;
  site: Site;
};

export type Reference = {
  from: number;
  to: number;
  kind:
    | "Call"
    | "Indirect call"
    | "Use"
    | "Write"
    | "Update"
    | "Address"
    | "Write element"
    | "Update element"
    | "Capture";
  site: Site;
  context: string;
  // Named inputs for an unambiguous direct call. Keep the expressions as
  // written, including nested calls, without evaluating them.
  inputs?: { parameter: number; expression: string }[];
};

export type CodeGraph = {
  symbols: MapSymbol[];
  references: Reference[];
  warnings: string[];
};

// The board language affects the palette, never what Clover compiles.
export const isCpp = (name: string) =>
  name.endsWith(".C") || /\.(cpp|cc|cxx|hh|hpp|hxx)$/i.test(name);
export const isSourceFile = (name: string) => /\.(c|cpp|cc|cxx)$/i.test(name);
const isHeader = (name: string) => /\.(h|hh|hpp|hxx)$/i.test(name);
export const supportsBlocks = (name: string) =>
  isSourceFile(name) || isHeader(name) || /\.txt$/i.test(name);

export function canMap(doc?: Doc) {
  return !!doc && !doc.bytes && (!!doc.cells || supportsBlocks(doc.name));
}

export const isVariable = (symbol: MapSymbol) =>
  ["Global", "Field", "Parameter", "Local"].includes(symbol.kind);

export const isCall = (ref: Reference) =>
  ref.kind === "Call" || ref.kind === "Indirect call";

// Do not treat unrelated C and C++ projects in a workspace as one program.
// Either language can still include a shared workspace header.
export const projectSource = (doc: Doc, other: Doc) =>
  doc.id !== other.id &&
  (isSourceFile(doc.name) || isHeader(doc.name)) &&
  !other.bytes &&
  !other.cells &&
  isSourceFile(other.name) &&
  isCpp(other.name) === isCpp(doc.name);

// Only pass source to the worker. A saved plot alone can be much larger than
// the entire program. Notebooks never link against other translation units.
export function mapSources(doc: Doc, files: Doc[], project: boolean) {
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
  return sources.map(({ id, name, source, cells }): Doc => ({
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
