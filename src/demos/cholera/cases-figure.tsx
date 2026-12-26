import type { Locale } from "@/i18n/config";
import { ChartLegend, LineChart } from "./line-chart";
import { decisionWeek, followUp } from "./model";
import { formatCount, weekSummaries } from "./view";

export type CasesTexts = {
  title: string;
  xAxis: string;
  yAxis: string;
  legend: { a: string; b: string; action: string };
  summary: string;
};

const weeks = decisionWeek + followUp;

/**
 * Cas déclarés par semaine dans les deux quartiers : 9 semaines avant le calcul, 13 après. L'axe
 * va toujours jusqu'à la semaine 13 ; le trait pointillé sépare les semaines 9 et 10.
 */
export function CasesFigure({
  cases,
  texts,
  locale,
}: {
  cases: readonly [readonly number[], readonly number[]];
  texts: CasesTexts;
  locale: Locale;
}) {
  const summaries = weekSummaries(cases, texts.summary, locale);
  return (
    <figure className="m-0 grid grid-cols-[minmax(0,1fr)] gap-3">
      <figcaption className="font-semibold">{texts.title}</figcaption>
      <LineChart
        label={[texts.title, ...summaries].join(" ")}
        xAxis={texts.xAxis}
        yAxis={texts.yAxis}
        weeks={weeks}
        xTicks={Array.from({ length: weeks }, (_, k) => k + 1)}
        series={[
          { key: "a", style: "solid", values: cases[0] },
          { key: "b", style: "dashed", values: cases[1] },
        ]}
        actionLine
        number={(value) => formatCount(value, locale)}
      />
      <ChartLegend
        entries={[
          { style: "solid", label: texts.legend.a },
          { style: "dashed", label: texts.legend.b },
        ]}
        action={texts.legend.action}
      />
    </figure>
  );
}
