import { Fragment, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  TriangleAlert,
} from "lucide-react";
import { IconButton } from "../common";
import { changedLines, type ReviewColumn } from "../../visual/emit";
import type { problem } from "../../visual/document";

function Source({
  title,
  column: { lines, changes },
  current,
}: {
  title: string;
  column: ReviewColumn;
  current: number;
}) {
  const ref = useRef<HTMLPreElement>(null);
  const count = lines.length;
  const start = changes[current]?.start ?? 0;
  useLayoutEffect(() => {
    const pre = ref.current!;
    const height = parseFloat(getComputedStyle(pre).lineHeight);
    pre.scrollTop = height * Math.max(0, start - 3);
  }, [start]);
  return (
    <section>
      <h3>
        {title}
        <small>
          {count === 0 ? "Empty" : count === 1 ? "1 line" : count + " lines"}
        </small>
      </h3>
      <pre ref={ref} aria-label={title} tabIndex={0}>
        {changes.map(({ start, end }, i) => (
          <Fragment key={start}>
            {lines.slice(changes[i - 1]?.end ?? 0, start).join("")}
            <mark data-current={i === current}>
              {lines.slice(start, end).join("")}
            </mark>
          </Fragment>
        ))}
        {lines.slice(changes.at(-1)?.end ?? 0).join("")}
      </pre>
    </section>
  );
}

export function Review({
  source,
  original,
  busy,
  issue,
  back,
  go,
  apply,
  saveCopy,
}: {
  source: string;
  original: string;
  busy: boolean;
  issue: ReturnType<typeof problem>;
  back: () => void;
  go: (id: string) => void;
  apply: (source: string, line: number) => void;
  saveCopy: (source: string) => void;
}) {
  const [error, tell] = useState("");
  const [current, select] = useState(0);
  const columns = useMemo(
    () => changedLines(original, source),
    [original, source],
  );
  const count = columns.generated.changes.length;
  const warning =
    error ||
    issue?.message ||
    (busy ? "Wait for the current run to finish." : "");
  return (
    <div className="visual-editor">
      <div className="visual-toolbar">
        <button autoFocus onClick={back}>
          <ArrowLeft />
          Back to blocks
        </button>
        <span className="fill" />
        {count > 1 && (
          <div className="visual-row">
            <IconButton
              label="Previous change"
              textLabel="Prev"
              onClick={() => select((current + count - 1) % count)}
            >
              <ChevronUp />
            </IconButton>
            <span role="status">
              Change {current + 1} of {count}
            </span>
            <IconButton
              label="Next change"
              textLabel="Next"
              onClick={() => select((current + 1) % count)}
            >
              <ChevronDown />
            </IconButton>
          </div>
        )}
        <IconButton
          label="Download code"
          textLabel="Download"
          disabled={!!issue}
          onClick={() => saveCopy(source)}
        >
          <Download />
        </IconButton>
        <button
          className="primary"
          disabled={!count || busy || !!issue}
          onClick={() => {
            try {
              apply(source, columns.generated.changes[current].start + 1);
            } catch (error) {
              tell((error as Error).message);
            }
          }}
        >
          <Check />
          Apply to code
        </button>
      </div>
      {warning && (
        <div className="map-warning" role="alert">
          <TriangleAlert />
          {warning}
          {issue?.node && (
            <button className="link" onClick={() => go(issue.node!.id)}>
              Show block
            </button>
          )}
        </div>
      )}
      <div className="visual-review">
        <Source
          title="Original source"
          column={columns.original}
          current={current}
        />
        <Source
          title="Generated source"
          column={columns.generated}
          current={current}
        />
      </div>
      <div className="map-summary">
        {count
          ? "Review the highlighted changes. Apply updates the source and records the edit in History."
          : "No changes to the source."}
      </div>
    </div>
  );
}
