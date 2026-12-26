import { t, plural } from "../../i18n/translate.ts";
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
          {count === 0
            ? t("Empty")
            : plural(count, "{count} line", "{count} lines")}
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
    (busy ? t("Wait for the current run to finish.") : "");
  return (
    <div className="visual-editor">
      <div className="visual-toolbar">
        <button autoFocus onClick={back}>
          <ArrowLeft />
          {t("Back to blocks")}
        </button>
        <span className="fill" />
        {count > 1 && (
          <div className="visual-row">
            <IconButton
              label={t("Previous change")}
              textLabel={t("Prev")}
              onClick={() => select((current + count - 1) % count)}
            >
              <ChevronUp />
            </IconButton>
            <span role="status">
              {t("Change {index} of {total}", {
                index: current + 1,
                total: count,
              })}
            </span>
            <IconButton
              label={t("Next change")}
              textLabel={t("Next")}
              onClick={() => select((current + 1) % count)}
            >
              <ChevronDown />
            </IconButton>
          </div>
        )}
        <IconButton
          label={t("Download code")}
          textLabel={t("Download")}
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
          {t("Apply to code")}
        </button>
      </div>
      {warning && (
        <div className="map-warning" role="alert">
          <TriangleAlert />
          {warning}
          {issue?.node && (
            <button className="link" onClick={() => go(issue.node!.id)}>
              {t("Show block")}
            </button>
          )}
        </div>
      )}
      <div className="visual-review">
        <Source
          title={t("Original source")}
          column={columns.original}
          current={current}
        />
        <Source
          title={t("Generated source")}
          column={columns.generated}
          current={current}
        />
      </div>
      <div className="map-summary">
        {count
          ? t(
              "Review the highlighted changes. Apply updates the source and records the edit in History.",
            )
          : t("No changes to the source.")}
      </div>
    </div>
  );
}
