import { msg } from "../i18n/translate.ts";
import { formatSpecifier } from "../editor/format.ts";
import {
  block,
  field,
  group,
  input,
  named,
  groups,
  type Block,
  type Index,
} from "./model.ts";

export const number = (value = "0") =>
  block("Number", field(msg("Value"), value, "number"));
export const text = (value = "Hello, Clover!") =>
  block("Text", field(msg("Text"), value, "text"));
export const reference = (name: string) =>
  block("Reference", field(msg("Variable"), name));
const operator = (op: string) => field(msg("Operator"), op, "operator");
const name = (value: string) => field(msg("Name"), value, "name");
const type = () => field(msg("Type"), "int", "type");
const body = (label = "Body", items: Block[] = []) =>
  group("flow", label, items, "braced");
const args = (values: Block[]) => group("arguments", msg("Arguments"), values);
const output = (value: Block) =>
  block(
    "Stream",
    field(msg("Stream"), "std::cout"),
    " << ",
    { ...args([value, text("\n")]), separator: " << " },
    ";",
  );
const value = (node = number()) => input(msg("Value"), node);
export const parameter = (param = "input") =>
  block("Parameter", type(), " ", name(param));
const result = () => block("Return", "return ", value(), ";");
const comparison = (left = number(), right = number("1")) =>
  block(
    "Compare",
    "(",
    input(msg("Left"), left),
    " ",
    operator("<"),
    " ",
    input(msg("Right"), right),
    ")",
  );
export const list = (items = [number("1"), number("2"), number("3")]) =>
  block("List", "{", group("items", msg("Items"), items), "}");

function fn(fnName: string, main: boolean, cpp: boolean) {
  const parameters = group(
    "parameters",
    msg("Parameters"),
    main ? [] : [parameter()],
  );
  if (!cpp) parameters.empty = "void";
  return block(
    "Function",
    field(msg("Return type"), "int", "type"),
    " ",
    name(fnName),
    "(",
    parameters,
    ") ",
    body(msg("Body"), [result()]),
  );
}

export function call(fnName: string, values: Block[], expression: boolean) {
  return block(
    expression ? "Result" : "Call",
    field(msg("Function"), fnName),
    "(",
    args(values),
    expression ? ")" : ");",
  );
}

export function callFor(fn: Block, expression: boolean) {
  const parameters = groups(fn).find((part) => part.role === "parameters");
  return call(
    named(fn),
    parameters?.items.map(() => number()) ?? [],
    expression,
  );
}

export const palette = {
  File: [
    msg("Main"),
    msg("Function"),
    msg("Include"),
    msg("Define"),
    msg("Namespace"),
    msg("Struct"),
    msg("Class"),
  ],
  Statements: [
    msg("Variable"),
    msg("Array"),
    msg("Set item"),
    msg("Assign"),
    msg("Change"),
    msg("Call"),
    msg("Print number"),
    msg("Print text"),
    msg("Read number"),
    msg("Return"),
  ],
  Control: [
    msg("If"),
    msg("If / else"),
    msg("Repeat"),
    msg("For each"),
    msg("While"),
    msg("Do while"),
    msg("Break"),
    msg("Continue"),
  ],
  Values: [
    msg("Number"),
    msg("Text"),
    msg("Reference"),
    msg("Operation"),
    msg("Compare"),
    msg("Logic"),
    msg("Unary"),
    msg("Function result"),
    msg("List"),
    msg("Lookup"),
    msg("Choose"),
    msg("Expression"),
  ],
  Other: [msg("Comment"), msg("Source")],
} as const;
export type Tool = (typeof palette)[keyof typeof palette][number];
export const valueTool = (tool: Tool) => palette.Values.some((t) => t === tool);
export function toolsFor(file: boolean, cpp = false, members = false) {
  return Object.entries(palette)
    .map(([category, tools]) => ({
      category,
      tools: (tools as readonly Tool[]).filter((tool) => {
        if (!cpp && ["Class", "Namespace", "For each"].includes(tool))
          return false;
        if (
          members &&
          (["Main", "Namespace", "Include", "Define"].includes(tool) ||
            (!cpp && tool === "Function"))
        )
          return false;
        if (category === "File") return file;
        if (file && category === "Statements")
          return tool === "Variable" || tool === "Array";
        return !file || category !== "Control";
      }),
    }))
    .filter((section) => section.tools.length);
}

export function uniqueName(index: Index, base: string) {
  const names = new Set([...index.nodes.values()].map((n) => named(n)));
  let candidate = base;
  for (let n = 2; names.has(candidate); n++) candidate = base + n;
  return candidate;
}

// Only choose a default C argument if we know its conversion. Never rewrite
// an existing format string. A user may have supplied widths or other inputs.
export function numericFormat(binding: Block, read: boolean) {
  const declared = named(binding, "Type");
  if (read && /\b(?:const|register|volatile)\b/.test(declared)) return;
  if (
    binding.kind === "Parameter" &&
    binding.parts.some((part) => typeof part === "string" && part.includes("["))
  )
    return;
  const type = declared
    .replace(
      /\b(?:const|volatile|static|extern|register|auto|_Thread_local)\b/g,
      "",
    )
    .trim()
    .replace(/\s+/g, " ")
    .replace(/^(signed|unsigned)$/, "$1 int")
    .replace(/^signed (?!char)/, "")
    .replace(/(short|long) int$/, "$1");
  if (type === "size_t") return "%zu";
  if (!read && (type === "bool" || type === "_Bool")) return "%d";
  return formatSpecifier(type, read);
}

// The palette builds the same model the reader produces. Starting with an
// empty file needs no hidden source template or platform-specific runtime.
export function createBlock(
  tool: Tool,
  index: Index,
  binding: string | Block = "value",
  cpp = false,
  members = false,
): Block {
  const variable = typeof binding === "string" ? binding : named(binding);
  const format = (read: boolean) =>
    typeof binding === "string" ? "%d" : (numericFormat(binding, read) ?? "%d");
  const fresh = (base: string) => uniqueName(index, base);
  switch (tool) {
    case "Main":
      return fn("main", true, cpp);
    case "Function":
      return fn(fresh("calculate"), false, cpp);
    case "Namespace":
      return block(
        "Namespace",
        "namespace ",
        name(fresh("helpers")),
        " ",
        group("file", msg("Contents"), [], "braced"),
      );
    case "Class":
    case "Struct":
      return block(
        "Record",
        tool.toLowerCase() + " ",
        name(fresh("Data")),
        " ",
        group(
          "file",
          msg("Members"),
          tool === "Class"
            ? [block("Source", field(msg("Source"), "public:", "code"))]
            : [],
          "braced",
        ),
        ";",
      );
    case "Include":
      return block(
        "Include",
        "#include ",
        field(msg("Header"), cpp ? "<iostream>" : "<stdio.h>"),
      );
    case "Define":
      return block(
        "Define",
        "#define ",
        name(fresh("LIMIT")),
        " ",
        field(msg("Value"), "10"),
      );
    case "Variable":
      if (members && !cpp)
        return block("Variable", type(), " ", name(fresh("value")), ";");
      return block(
        "Variable",
        type(),
        " ",
        name(fresh("value")),
        " = ",
        value(),
        ";",
      );
    case "Array":
      if (members && !cpp)
        return block(
          "Array",
          type(),
          " ",
          name(fresh("items")),
          "[",
          field(msg("Size"), "3"),
          "];",
        );
      return block(
        "Array",
        type(),
        " ",
        name(fresh("items")),
        "[",
        field(msg("Size"), ""),
        "] = ",
        value(list()),
        ";",
      );
    case "Set item":
      return block(
        "Assign",
        input(msg("Array"), reference(variable)),
        "[",
        input(msg("Index"), number()),
        "] ",
        operator("="),
        " ",
        value(),
        ";",
      );
    case "Assign":
      return block(
        "Assign",
        field(msg("Target"), variable),
        " ",
        operator("="),
        " ",
        value(),
        ";",
      );
    case "Change":
      return block(
        "Change",
        field(msg("Target"), variable),
        operator("++"),
        ";",
      );
    case "Call":
      return call("calculate", [], false);
    case "Print number":
      if (cpp) return output(variable === "0" ? number() : reference(variable));
      return block(
        "Print",
        field(msg("Function"), "printf"),
        "(",
        args([
          text(format(false) + "\n"),
          variable === "0" ? number() : reference(variable),
        ]),
        ");",
      );
    case "Print text":
      if (cpp) return output(text());
      return block(
        "Print",
        field(msg("Function"), "puts"),
        "(",
        args([text()]),
        ");",
      );
    case "Read number":
      if (cpp)
        return block(
          "Stream",
          field(msg("Stream"), "std::cin"),
          " >> ",
          { ...args([reference(variable)]), separator: " >> " },
          ";",
        );
      return block(
        "Read",
        field(msg("Function"), "scanf"),
        "(",
        args([
          text(format(true)),
          block("Unary", operator("&"), value(reference(variable))),
        ]),
        ");",
      );
    case "Return":
      return result();
    case "If":
    case "If / else":
      return block(
        "If",
        "if (",
        input(msg("Condition"), comparison()),
        ") ",
        body(msg("Then")),
        ...(tool === "If / else" ? [" else ", body(msg("Else"))] : []),
      );
    case "While":
      return block(
        "While",
        "while (",
        input(msg("Condition"), number()),
        ") ",
        body(),
      );
    case "Do while":
      return block(
        "Do",
        "do ",
        body(),
        " while (",
        input(msg("Condition"), number()),
        ");",
      );
    case "For each":
      return block(
        "Range",
        "for (",
        field(msg("Type"), "const auto&", "type"),
        " ",
        name(fresh("item")),
        " : ",
        input(msg("Range"), reference(variable)),
        ") ",
        body(),
      );
    case "Repeat": {
      const counter = fresh("i");
      return block(
        "For",
        "for (",
        type(),
        " ",
        name(counter),
        " = ",
        input(msg("From"), number()),
        "; ",
        input(msg("Condition"), comparison(reference(counter), number("3"))),
        "; ",
        field(msg("Step"), "++", "operator"),
        name(counter),
        ") ",
        body(),
      );
    }
    case "Break":
      return block("Break", "break;");
    case "Continue":
      return block("Continue", "continue;");
    case "Number":
      return number("1");
    case "Text":
      return text();
    case "Reference":
      return reference(variable);
    case "Operation":
      return block(
        "Operation",
        "(",
        input(msg("Left"), number()),
        " ",
        operator("+"),
        " ",
        input(msg("Right"), number("1")),
        ")",
      );
    case "Compare":
      return comparison();
    case "Logic":
      return block(
        "Logic",
        "(",
        input(msg("Left"), number("1")),
        " ",
        operator("&&"),
        " ",
        input(msg("Right"), number("1")),
        ")",
      );
    case "Unary":
      return block("Unary", operator("!"), value());
    case "Function result":
      return call("calculate", [number()], true);
    case "List":
      return list();
    case "Lookup":
      return block(
        "Lookup",
        input(msg("Array"), reference(variable)),
        "[",
        input(msg("Index"), number()),
        "]",
      );
    case "Choose":
      return block(
        "Choose",
        "(",
        input(msg("Condition"), number("1")),
        " ? ",
        input(msg("Yes"), number("1")),
        " : ",
        input(msg("No"), number()),
        ")",
      );
    case "Comment":
      return block("Comment", field(msg("Comment"), "// Note", "code"));
    case "Expression":
      return block("Expression", field(msg("Expression"), "0", "code"));
    case "Source":
      return block("Source", field(msg("Source"), "/* Source */", "code"));
  }
}
