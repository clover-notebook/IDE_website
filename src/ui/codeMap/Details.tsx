import { t } from "../../i18n/translate.ts";
import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Blocks,
  ChevronRight,
  Pin,
  PinOff,
  Search,
} from "lucide-react";
import { rem } from "../scale";
import { cardId, type Diagram } from "../../codeMap/layout";
import {
  isCall,
  type CodeGraph,
  type MapSymbol,
  type Reference,
  type Site,
} from "../../codeMap/model";
import type { Doc } from "../../model";
import { librarySignature } from "../../editor/signatures";
import {
  describeContext,
  referenceKinds,
  stepKinds,
} from "../../codeMap/model";
import { rich } from "../../i18n/rich";
import {
  caption,
  ink,
  symbolName,
  description as symbolDescription,
} from "./Drawing";

type Actions = { select: (id: number) => void; jump: (site: Site) => void };

function label(site: Site, files: Map<string, Doc>) {
  const file = files.get(site.file)!;
  const unit =
    site.cell && file.cells
      ? t("Cell {n}", {
          n: file.cells.findIndex((c) => c.id === site.cell) + 1,
        })
      : file.name;
  return unit + " · L" + site.line;
}

function Symbols({
  items,
  graph,
  select,
  files,
}: Pick<Actions, "select"> & {
  items: MapSymbol[];
  graph: CodeGraph;
  files: Map<string, Doc>;
}) {
  const [limit, show] = useState(40);
  return (
    <div className="map-symbols">
      {items.slice(0, limit).map((s) => (
        <button key={s.id} onClick={() => select(s.id)} title={s.declaration}>
          <span>
            <code>{symbolName(s)}</code>
            <small>
              <span style={{ color: "var(--" + ink[s.kind] + ")" }}>
                {t(s.kind)}
              </span>
              {s.owner !== undefined &&
                " · " + symbolName(graph.symbols[s.owner])}
              {s.site && " · " + label(s.site, files)}
            </small>
          </span>
          <ChevronRight />
        </button>
      ))}
      {items.length > limit && (
        <button className="link" onClick={() => show(limit + 40)}>
          {t("Show more")}
        </button>
      )}
    </div>
  );
}

function Sites({
  title,
  items,
  graph,
  files,
  select,
  jump,
  incoming = false,
  parameter,
}: Actions & {
  title: string;
  items: Reference[];
  graph: CodeGraph;
  files: Map<string, Doc>;
  incoming?: boolean;
  parameter?: number;
}) {
  const [limit, show] = useState(25);
  if (!items.length) return null;
  return (
    <section>
      <h4>
        {title} <span>{items.length}</span>
      </h4>
      {items
        .slice(0, limit)
        .map(({ from, to, kind, site, context, inputs }, i) => {
          const other = graph.symbols[incoming ? from : to];
          const description = label(site, files);
          return (
            <div className="map-site" key={i}>
              <button
                onClick={() => select(other.id)}
                aria-label={t("Inspect {name}", { name: symbolName(other) })}
              >
                <code style={{ color: "var(--" + ink[other.kind] + ")" }}>
                  {symbolName(other)}
                </code>
                {from === to && <small>{t("Recursive")}</small>}
                {kind !== "Call" && <small>{t(referenceKinds[kind])}</small>}
                <ChevronRight />
              </button>
              <button
                onClick={() => jump(site)}
                title={t("Open {name}", { name: description })}
                aria-label={t("Open {name} at {place} · column {column}", {
                  name: symbolName(graph.symbols[to]),
                  place: description,
                  column: site.col,
                })}
              >
                {context.length > 0 && <span>{describeContext(context)}</span>}
                {inputs
                  ?.filter(
                    (input) =>
                      parameter === undefined || input.parameter === parameter,
                  )
                  .map((input) => (
                    <code className="map-input" key={input.parameter}>
                      {graph.symbols[input.parameter].name} ← {input.expression}
                    </code>
                  ))}
                <code>{site.text}</code>
                <small>
                  {description} <ArrowUpRight />
                </small>
              </button>
            </div>
          );
        })}
      {items.length > limit && (
        <button className="link" onClick={() => show(limit + 25)}>
          {t("Show more")}
        </button>
      )}
    </section>
  );
}

export function Details({
  selected,
  graph,
  all,
  files,
  select,
  jump,
  pinned,
  togglePin,
  edit,
}: Actions & {
  selected: MapSymbol;
  graph: CodeGraph;
  all: Diagram;
  files: Map<string, Doc>;
  pinned: boolean;
  togglePin: () => void;
  edit?: () => void;
}) {
  const [query, search] = useState("");
  const term = query.trim().toLowerCase();
  const matches = useMemo(
    () =>
      term
        ? graph.symbols.filter((s) =>
            symbolName(s).toLowerCase().includes(term),
          )
        : [],
    [term, graph],
  );
  const variables = all.cards.get(selected.id)?.variables ?? [];
  const { incoming, outgoing, otherUses, supplied } = useMemo(() => {
    const incoming = graph.references.filter((r) => r.to === selected.id);
    const outgoing = graph.references.filter((r) => r.from === selected.id);
    const otherUses = outgoing.filter(
      (r) => !isCall(r) && cardId(graph.symbols[r.to]) !== selected.id,
    );
    const supplied =
      selected.kind === "Parameter"
        ? graph.references.filter(
            (r) =>
              r.to === selected.owner &&
              r.inputs?.some((input) => input.parameter === selected.id),
          )
        : [];
    return { incoming, outgoing, otherUses, supplied };
  }, [graph, selected]);
  function choose(id: number) {
    search("");
    select(id);
  }
  const props = { graph, files, select: choose, jump };
  const { name, kind, site, owner, steps } = selected;
  const library = kind === "External" ? librarySignature(name) : undefined;
  const [showSteps, setSteps] = useState(false);
  const [stepCount, increase] = useState(50);
  return (
    <aside className="map-details" aria-label={t("Symbol details")}>
      <label className="map-search">
        <Search />
        <input
          type="search"
          aria-label={t("Find a symbol")}
          placeholder={t("Find a function or variable…")}
          value={query}
          onChange={(e) => search(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && matches.length) choose(matches[0].id);
            if (e.key === "Escape" && query) {
              e.preventDefault();
              search("");
            }
          }}
        />
      </label>
      {term ? (
        <div className="map-scroll" key={term}>
          <h4 role="status">
            {matches.length ? t("Results") : t("No symbols found")}{" "}
            <span>{matches.length || ""}</span>
          </h4>
          <Symbols {...props} items={matches} />
        </div>
      ) : (
        <div className="map-scroll" key={selected.id}>
          <div className="map-definition">
            <small style={{ color: "var(--" + ink[kind] + ")" }}>
              {caption(selected)}
            </small>
            <h3 aria-live="polite">{symbolName(selected)}</h3>
            {library && <small>{t("Matching library signature")}</small>}
            {kind !== "Cell" && (
              <code>{library ?? symbolDescription(selected)}</code>
            )}
            {selected.documentation && (
              <p className="map-doc">{selected.documentation}</p>
            )}
            {owner !== undefined && (
              <button onClick={() => choose(owner)}>
                {rich("In <code>{owner}</code>", {
                  owner: symbolName(graph.symbols[owner]),
                })}{" "}
                <ChevronRight />
              </button>
            )}
            {owner !== undefined && (
              <button onClick={togglePin}>
                {pinned ? <PinOff /> : <Pin />}
                {pinned ? t("Unpin from map") : t("Pin to map")}
              </button>
            )}
            {site && (
              <button
                className="link"
                onClick={() => jump(site)}
                title={t("Open in editor")}
              >
                {label(site, files)} <ArrowUpRight />
              </button>
            )}
            {edit && (
              <button className="link" onClick={edit}>
                <Blocks />
                {t("Edit visually")}
              </button>
            )}
          </div>
          {steps && steps.length > 0 && (
            <div className="map-switch">
              <button aria-pressed={!showSteps} onClick={() => setSteps(false)}>
                {t("Connections")}
              </button>
              <button aria-pressed={showSteps} onClick={() => setSteps(true)}>
                {t("Steps ({number})", { number: steps.length })}
              </button>
            </div>
          )}
          {showSteps && steps ? (
            <section className="map-steps">
              <h4>{t("Source order")}</h4>
              {steps.slice(0, stepCount).map(({ site, depth, kind }, i) => (
                <div
                  key={i}
                  style={{ paddingInlineStart: rem(Math.min(depth, 8) * 12) }}
                >
                  <button
                    title={t("Open {name}", { name: label(site, files) })}
                    onClick={() => jump(site)}
                  >
                    <span>
                      <b>{t(stepKinds[kind])}</b> L{site.line} <ArrowUpRight />
                    </span>
                    <code>{site.text}</code>
                  </button>
                </div>
              ))}
              {stepCount < steps.length && (
                <button
                  className="link"
                  onClick={() => increase(stepCount + 50)}
                >
                  {t("Show more steps")}
                </button>
              )}
            </section>
          ) : (
            <>
              <Sites
                {...props}
                title={t("Supplied by")}
                incoming
                items={supplied}
                parameter={selected.id}
              />
              <Sites
                {...props}
                title={t("Called by")}
                incoming
                items={incoming.filter(isCall)}
              />
              <Sites
                {...props}
                title={t("Calls")}
                items={outgoing.filter(isCall)}
              />
              <Sites
                {...props}
                title={t("Used by")}
                incoming
                items={incoming.filter((r) => !isCall(r))}
              />
              <Sites {...props} title={t("Uses")} items={otherUses} />
              {variables.length > 0 && (
                <section>
                  <h4>
                    {t("Variables")}
                    <span>{variables.length}</span>
                  </h4>
                  <Symbols {...props} items={variables} />
                </section>
              )}
              {!incoming.length &&
                !outgoing.length &&
                !variables.length &&
                !supplied.length && (
                  <p className="muted">{t("No references in this map.")}</p>
                )}
            </>
          )}
        </div>
      )}
    </aside>
  );
}
