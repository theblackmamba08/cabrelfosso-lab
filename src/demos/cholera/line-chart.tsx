import { actionLineX, caseTicks, plot, viewBox, weekAt, yAt } from "./chart";

/** Deux styles, jamais la couleur seule : trait plein et disques ; tirets et carrés. */
export type SeriesStyle = "solid" | "dashed";

const styles: Record<SeriesStyle, { color: string; dash?: string }> = {
  solid: { color: "var(--accent)" },
  dashed: { color: "var(--ink)", dash: "9 5" },
};

export type Series = { key: string; style: SeriesStyle; values: readonly number[] };

function Marker({ style, x, y, size = 4 }: { style: SeriesStyle; x: number; y: number; size?: number }) {
  const { color } = styles[style];
  return style === "solid" ? (
    <circle cx={x.toFixed(2)} cy={y.toFixed(2)} r={size} fill={color} />
  ) : (
    <rect x={(x - size).toFixed(2)} y={(y - size).toFixed(2)} width={2 * size} height={2 * size} fill={color} />
  );
}

const bottom = plot.top + plot.height;
const right = plot.left + plot.width;

/**
 * Cas par semaine, sans état : axe horizontal des semaines (de 1 à `weeks`), axe vertical à partir
 * de 0. Le SVG s'étire avec la colonne ; la taille du texte compense, comme pour 3-SAT.
 */
export function LineChart({
  label,
  xAxis,
  yAxis,
  weeks,
  xTicks,
  series,
  actionLine = false,
  number,
}: {
  /** Nom accessible : titre et résumé. */
  label: string;
  xAxis: string;
  yAxis: string;
  weeks: number;
  xTicks: readonly number[];
  series: readonly Series[];
  actionLine?: boolean;
  number: (value: number) => string;
}) {
  const ticks = caseTicks(Math.max(0, ...series.flatMap(({ values }) => values)));
  const top = ticks.at(-1)!;
  const marker = weeks > 15 ? 3 : 4;
  return (
    <svg
      viewBox={`0 0 ${viewBox.width} ${viewBox.height}`}
      role="img"
      aria-label={label}
      className="h-auto w-full fill-ink-muted text-[26px] min-[480px]:text-[16px] lg:text-[13px]"
    >
      <text x="0" y={plot.top - 16}>
        {yAxis}
      </text>
      {ticks.map((tick) => (
        <g key={tick}>
          <line x1={plot.left} y1={yAt(tick, top)} x2={right} y2={yAt(tick, top)} stroke="var(--line)" />
          <text x={plot.left - 8} y={yAt(tick, top)} dy="0.35em" textAnchor="end">
            {number(tick)}
          </text>
        </g>
      ))}
      {xTicks.map((week) => (
        <text key={week} x={weekAt(week, weeks)} y={bottom} dy="1.3em" textAnchor="middle">
          {week}
        </text>
      ))}
      <line x1={plot.left} y1={bottom} x2={right} y2={bottom} stroke="var(--ink-muted)" />
      <line x1={plot.left} y1={plot.top} x2={plot.left} y2={bottom} stroke="var(--ink-muted)" />
      <text x={right} y={bottom} dy="2.6em" textAnchor="end">
        {xAxis}
      </text>
      {actionLine && (
        <line
          data-action-line=""
          x1={actionLineX(weeks)}
          y1={plot.top}
          x2={actionLineX(weeks)}
          y2={bottom}
          stroke="var(--ink-muted)"
          strokeWidth="2"
          strokeDasharray="2 4"
        />
      )}
      {series.map(({ key, style, values }) => (
        <g key={key} data-series={key}>
          <polyline
            points={values.map((value, k) => `${weekAt(k + 1, weeks).toFixed(2)},${yAt(value, top).toFixed(2)}`).join(" ")}
            fill="none"
            stroke={styles[style].color}
            strokeWidth="2"
            strokeDasharray={styles[style].dash}
          />
          {values.map((value, k) => (
            <Marker key={k} style={style} x={weekAt(k + 1, weeks)} y={yAt(value, top)} size={marker} />
          ))}
        </g>
      ))}
    </svg>
  );
}

/** Légende : un trait et un marqueur par série, puis, s'il y a lieu, le trait de l'action. */
export function ChartLegend({
  entries,
  action,
}: {
  entries: ReadonlyArray<{ style: SeriesStyle; label: string }>;
  action?: string;
}) {
  return (
    <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-ink-muted">
      {entries.map(({ style, label }) => (
        <li key={label} className="flex items-center gap-2">
          <svg width="44" height="14" aria-hidden="true" className="shrink-0">
            <line x1="0" y1="7" x2="44" y2="7" stroke={styles[style].color} strokeWidth="2" strokeDasharray={styles[style].dash} />
            <Marker style={style} x={22} y={7} />
          </svg>
          {label}
        </li>
      ))}
      {action && (
        <li className="flex items-center gap-2">
          <svg width="44" height="14" aria-hidden="true" className="shrink-0">
            <line x1="22" y1="0" x2="22" y2="14" stroke="var(--ink-muted)" strokeWidth="2" strokeDasharray="2 4" />
          </svg>
          {action}
        </li>
      )}
    </ul>
  );
}
