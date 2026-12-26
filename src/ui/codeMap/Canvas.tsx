import { t } from "../../i18n/translate.ts";
import {
  Focus,
  Maximize,
  Minus,
  Plus,
  RotateCcw,
  Download,
  Variable,
} from "lucide-react";
import { IconButton } from "../common";
import { rem } from "../scale";
import { Drawing, Paper, saveSvg, viewBox } from "./Drawing";
import { useMapView, type Interaction } from "./useMapView";

export function Canvas(
  props: Interaction & {
    title: string;
    reset: () => void;
    toggleFocus: () => void;
    toggleVariables: () => void;
    limited: boolean;
  },
) {
  const {
    diagram,
    selected,
    title,
    variables,
    focus,
    limited,
    toggleVariables,
    toggleFocus,
    reset,
  } = props;
  const {
    svg,
    events,
    box,
    view,
    frame,
    zoomTo,
    centerSelection,
    fitDiagram,
    resetView,
  } = useMapView(props);
  return (
    <section className="map-work" aria-label={t("Diagram")}>
      <div className="map-options">
        <button
          aria-pressed={variables}
          onClick={toggleVariables}
          title={t("Show parameters, variables and return values")}
        >
          <Variable />
          {t("Variables")}
        </button>
        <button
          aria-pressed={focus}
          disabled={limited}
          onClick={toggleFocus}
          title={
            limited
              ? t("Large map · Search for a block to focus on")
              : t("Show only the selected block and its connections")
          }
        >
          <Focus />
          {t("Focus")}
        </button>
        <span className="fill" />
        <button
          className="map-export"
          aria-label={t("Download SVG")}
          title={t("Download the diagram as SVG")}
          onClick={() => saveSvg(svg.current!, diagram, title)}
        >
          <Download /> <span>SVG</span>
        </button>
      </div>
      <div className="map-stage">
        <svg
          ref={svg}
          role="group"
          aria-label={t("Code diagram")}
          width="100%"
          height="100%"
          viewBox={viewBox(box)}
          style={{
            backgroundSize:
              rem(Math.max(15, 20 * view.zoom)) +
              " " +
              rem(Math.max(15, 20 * view.zoom)),
            backgroundPosition:
              rem(-box.x * view.zoom) + " " + rem(-box.y * view.zoom),
          }}
          {...events}
        >
          <title>{t("{file} · Code map", { file: title })}</title>
          <desc>
            {t(
              "Solid arrows show calls. Dashed arrows show references. Select a symbol for its source locations.",
            )}
          </desc>
          <Paper frame={frame} title={title} />
          <Drawing
            diagram={diagram}
            selected={selected}
            variables={variables}
          />
        </svg>
      </div>
      <div className="map-controls">
        <IconButton
          label={t("Zoom out")}
          textLabel="−"
          onClick={() => zoomTo(view.zoom / 1.2)}
        >
          <Minus />
        </IconButton>
        <button
          className="map-percent"
          aria-label={t("Actual size")}
          title={t("Actual size · Center selection")}
          onClick={centerSelection}
        >
          {Math.round(view.zoom * 100)}%
        </button>
        <IconButton
          label={t("Zoom in")}
          textLabel="+"
          onClick={() => zoomTo(view.zoom * 1.2)}
        >
          <Plus />
        </IconButton>
        <span className="separator" />
        <IconButton
          label={t("Fit diagram")}
          textLabel={t("Fit")}
          onClick={fitDiagram}
        >
          <Maximize />
        </IconButton>
        <IconButton
          label={t("Reset layout")}
          textLabel={t("Reset")}
          onClick={() => {
            reset();
            resetView();
          }}
        >
          <RotateCcw />
        </IconButton>
        <span className="fill" />
        <span className="map-key">{t("Calls")}</span>
        <span className="map-key uses">{t("Uses")}</span>
      </div>
    </section>
  );
}
