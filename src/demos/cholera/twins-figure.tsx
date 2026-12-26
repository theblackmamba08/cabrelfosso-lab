import type { Locale } from "@/i18n/config";
import { ChartLegend, LineChart } from "./line-chart";
import { expectedCases, twinWeeks, worlds } from "./model";
import { formatCount, twinSummary, type TwinAction } from "./view";

export type TwinsTexts = {
  xAxis: string;
  yAxis: string;
  legend: { water: string; contact: string };
  summary: string;
  summaryNone: string;
};

/** Les deux épidémies possibles dans le quartier A, sans le hasard des déclarations, sur 30 semaines. */
export function TwinsFigure({ action, texts, locale }: { action: TwinAction; texts: TwinsTexts; locale: Locale }) {
  const [water] = expectedCases(worlds.water, twinWeeks, action);
  const [contact] = expectedCases(worlds.contact, twinWeeks, action);
  const summary = twinSummary(action, texts);
  return (
    <figure className="m-0 grid grid-cols-[minmax(0,1fr)] gap-3">
      <LineChart
        label={summary}
        xAxis={texts.xAxis}
        yAxis={texts.yAxis}
        weeks={twinWeeks}
        xTicks={[1, 5, 10, 15, 20, 25, 30]}
        series={[
          { key: "water", style: "solid", values: Array.from(water) },
          { key: "contact", style: "dashed", values: Array.from(contact) },
        ]}
        number={(value) => formatCount(value, locale)}
      />
      <figcaption className="grid gap-3">
        <ChartLegend
          entries={[
            { style: "solid", label: texts.legend.water },
            { style: "dashed", label: texts.legend.contact },
          ]}
        />
        <p data-twin-summary="">{summary}</p>
      </figcaption>
    </figure>
  );
}
