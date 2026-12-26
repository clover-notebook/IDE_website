import { matchItems } from "../matchItems.ts";
import {
  isBody,
  type Block,
  type Field,
  type Group,
  type Part,
} from "./model.ts";

export function fieldText(part: Field) {
  // Replacing 1 in x-1 with a negative value must not form the -- token.
  if (part.control === "number" && /^[+-]/.test(part.text))
    return "(" + part.text + ")";
  return part.control === "text" ? JSON.stringify(part.text) : part.text;
}

// The same renderer supplies previews, node captions and the final patch.
// Only new or structurally changed groups need any layout decisions.
export function emit(node: Block, indent = 4): string {
  const pad = (depth: number) => " ".repeat(indent * depth);
  function list(part: Group, depth: number): string {
    const braced = part.braces === "braced";
    const inside = depth + Number(braced);
    const items = part.items.map((child) => render(child, inside));
    if (part.braces === "single" && items.length === 1) return items[0];
    let content: string;
    const gaps = part.gaps;
    if (gaps && gaps.length === items.length + 1) {
      content = gaps[0];
      for (let i = 0; i < items.length; i++) content += items[i] + gaps[i + 1];
    } else if (!isBody(part)) {
      content = items.length
        ? items.join(part.separator ?? ", ")
        : (part.empty ?? "");
    } else if (!items.length) content = "";
    else {
      const separator = "\n" + pad(inside);
      content = items.join(separator);
      content = braced
        ? separator + content + "\n" + pad(depth)
        : content + "\n";
    }
    return braced ? "{" + content + "}" : content;
  }
  function piece(part: Part, depth: number) {
    if (typeof part === "string") return part;
    if (part.tag === "field") return fieldText(part);
    if (part.tag === "input") return render(part.value, depth);
    return list(part, depth);
  }
  function render(block: Block, depth: number): string {
    return block.parts.map((part) => piece(part, depth)).join("");
  }
  return render(node, 0);
}

export type ReviewColumn = {
  lines: string[];
  changes: { start: number; end: number }[];
};

// Store the line endings with the lines. A blank line or a missing final
// newline is a real edit, and concatenating the pieces recovers the source.
function column(source: string): ReviewColumn {
  return { lines: source.match(/[^\n]*\n|[^\n]+$/g) ?? [], changes: [] };
}

export function changedLines(before: string, after: string) {
  const original = column(before);
  const generated = column(after);
  if (before !== after) {
    const matches = matchItems(original.lines, generated.lines);
    let left = 0,
      right = 0;
    function record(i: number, j: number) {
      if (i !== left || j !== right) {
        original.changes.push({ start: left, end: i });
        generated.changes.push({ start: right, end: j });
      }
      left = i + 1;
      right = j + 1;
    }
    matches.forEach((j, i) => {
      if (j >= 0) record(i, j);
    });
    record(original.lines.length, generated.lines.length);
  }
  return { original, generated };
}
