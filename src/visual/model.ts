import { msg, t } from "../i18n/translate.ts";
import { uid } from "../model.ts";

// A block is a lossless template. Strings keep punctuation, comments and
// spacing. Fields, input sockets and ordered groups are the editable pieces.
// Positions on the canvas are deliberately independent of program meaning.
// The identifiers remain stable in the draft and across language changes.
export const maxBlocks = 24000;
export const kindNames = {
  Program: msg("Program"),
  Function: msg("Function"),
  Namespace: msg("Namespace"),
  Record: msg("Record"),
  Stream: msg("Stream"),
  Parameter: msg("Parameter"),
  Include: msg("Include"),
  Define: msg("Define"),
  Variable: msg("Variable"),
  Array: msg("Array"),
  Assign: msg("Assign"),
  Change: msg("Change"),
  Call: msg("Call"),
  Print: msg("Print"),
  Read: msg("Read"),
  If: msg("If"),
  While: msg("While"),
  For: msg("For"),
  Range: msg("Range"),
  Do: msg("Do"),
  Switch: msg("Switch"),
  Return: msg("Return||statement"),
  Break: msg("Break"),
  Continue: msg("Continue"),
  Comment: msg("Comment"),
  Source: msg("Source"),
  Number: msg("Number"),
  Text: msg("Text"),
  Reference: msg("Reference"),
  Operation: msg("Operation"),
  Compare: msg("Compare"),
  Logic: msg("Logic"),
  Unary: msg("Unary"),
  Lookup: msg("Lookup"),
  List: msg("List"),
  Result: msg("Result"),
  Choose: msg("Choose"),
  Expression: msg("Expression"),
} as const;
export type Kind = keyof typeof kindNames;

export type Block = {
  id: string;
  kind: Kind;
  parts: Part[];
  line?: number;
};

export const validName = (text: string) =>
  /^[\p{L}_$][\p{L}\p{N}\p{M}_$]*$/u.test(text);

// Keep the number control for ordinary C and C++ literals. Library-defined
// suffixes and compiler extensions stay editable as verbatim expressions.
export function validNumber(text: string) {
  if (text === "true" || text === "false") return true;
  const token = text.replace(/^[+-]/, "");
  const literal = /^0x/i.test(token)
    ? token.replace(/(?<=[\da-f])'(?=[\da-f])/gi, "")
    : token.replace(/(?<=\d)'(?=\d)/g, "");
  if (
    /^(?:0x[\da-f]+|0b[01]+|0[0-7]*|[1-9]\d*)(?:u(?:ll|[lz])?|(?:ll|[lz])u?)?$/i.test(
      literal,
    )
  )
    return true;
  return /^(?:(?:\d+\.\d*|\.\d+)(?:e[+-]?\d+)?|\d+e[+-]?\d+|0x(?:[\da-f]+(?:\.[\da-f]*)?|\.[\da-f]+)p[+-]?\d+)[fl]?$/i.test(
    literal,
  );
}

export type Field = {
  tag: "field";
  label: string;
  text: string;
  control: "name" | "type" | "operator" | "text" | "number" | "code" | "plain";
};

export type Input = { tag: "input"; label: string; value: Block };
export type Group = {
  tag: "group";
  id: string;
  label: string;
  role: "file" | "flow" | "arguments" | "items" | "parameters";
  items: Block[];
  // A group parsed from text owns the exact gaps around its children. The
  // gaps of a newly built group come from the user's indentation setting.
  gaps?: string[];
  braces?: "braced" | "single";
  empty?: string;
  separator?: " << " | " >> ";
};
export type Part = string | Field | Input | Group;

export function block(kind: Kind, ...parts: Part[]): Block {
  return { id: uid(), kind, parts };
}
export function field(
  label: string,
  text: string,
  control: Field["control"] = "plain",
): Field {
  return { tag: "field", label, text, control };
}
export function input(label: string, value: Block): Input {
  return { tag: "input", label, value };
}
export function group(
  role: Group["role"],
  label: string,
  items: Block[] = [],
  braces?: Group["braces"],
): Group {
  return { tag: "group", id: uid(), role, label, items, braces };
}
export const isBody = (part: Group) =>
  part.role === "file" || part.role === "flow";
// A loop header can spell the counter more than once. Editing its name
// updates every occurrence while preserving the original spaces and style.
export function fields(node: Block) {
  const result: Field[] = [];
  for (const part of node.parts)
    if (
      typeof part !== "string" &&
      part.tag === "field" &&
      !result.some((f) => f.label === part.label)
    )
      result.push(part);
  return result;
}
export const groups = (node: Block) =>
  node.parts.filter(
    (p): p is Group => typeof p !== "string" && p.tag === "group",
  );
export const bodies = (node: Block) => groups(node).filter(isBody);
export const named = (node: Block, label = "Name") =>
  fields(node).find((f) => f.label === label)?.text ?? "";

export function inputs(node: Block): Input[] {
  const result: Input[] = [];
  for (const part of node.parts) {
    if (typeof part === "string" || part.tag === "field") continue;
    if (part.tag === "input") result.push(part);
    else if (part.role === "arguments" || part.role === "items") {
      part.items.forEach((value, i) => {
        const label =
          part.role === "items"
            ? t("Item {n}", { n: i + 1 })
            : node.kind === "Stream"
              ? t("Value {n}", { n: i + 1 })
              : node.kind === "Print" || node.kind === "Read"
                ? named(node, "Function") === "puts"
                  ? t("Text")
                  : i === 0
                    ? t("Format")
                    : t("Value {n}", { n: i })
                : t("Argument {n}", { n: i + 1 });
        result.push(input(label, value));
      });
    }
  }
  return result;
}

export const isValue = (node: Block) =>
  [
    "Number",
    "Text",
    "Reference",
    "Operation",
    "Compare",
    "Logic",
    "Unary",
    "Lookup",
    "List",
    "Result",
    "Choose",
    "Expression",
  ].includes(node.kind);

export const operatorKinds = {
  Operation: ["+", "-", "*", "/", "%", "<<", ">>", "&", "|", "^"],
  Compare: ["==", "!=", "<", ">", "<=", ">="],
  Logic: ["&&", "||"],
  Unary: ["!", "-", "+", "~", "*", "&"],
  Assign: ["=", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "<<=", ">>="],
  Change: ["++", "--"],
};

export function children(node: Block) {
  const result: Block[] = [];
  for (const part of node.parts) {
    if (typeof part === "string") continue;
    if (part.tag === "input") result.push(part.value);
    else if (part.tag === "group") result.push(...part.items);
  }
  return result;
}

// Index both kinds of connection. A data input owns a single expression.
// Each flow group owns its sequence, including the two arms of a branch.
export function indexProgram(
  program: Block,
  loose: { scope: string; node: Block }[],
) {
  const nodes = new Map<string, Block>();
  const lists = new Map<string, Group>();
  const owner = new Map<string, Block>();
  const listOf = new Map<string, Group>();
  function visit(node: Block, parent?: Block, list?: Group) {
    if (nodes.has(node.id))
      throw Error(t("A block cannot own itself or appear in two places."));
    nodes.set(node.id, node);
    if (parent) owner.set(node.id, parent);
    if (list) listOf.set(node.id, list);
    for (const part of node.parts) {
      if (typeof part === "string") continue;
      if (part.tag === "input") visit(part.value, node);
      if (part.tag === "group") {
        lists.set(part.id, part);
        owner.set(part.id, node);
        for (const child of part.items) visit(child, node, part);
      }
    }
  }
  visit(program);
  const detached = new Map<string, string>();
  for (const entry of loose) {
    visit(entry.node);
    detached.set(entry.node.id, entry.scope);
  }
  return { nodes, lists, owner, listOf, detached };
}
export type Index = ReturnType<typeof indexProgram>;

export function contains(index: Index, ancestor: string, id: string) {
  for (let key: string | undefined = id; key; key = index.owner.get(key)?.id)
    if (key === ancestor) return true;
  return false;
}
