import type { Locale } from "@/i18n/config";
import { percentAt, viewBox } from "./chart";
import type { Interval } from "./estimate";
import { formatPercent, intervalText } from "./view";

export type IntervalTexts = { title: string; before: string; after: string; value: string };

const ticks = [0, 25, 50, 75, 100];

/** Une barre : l'intervalle sur l'échelle de 0 à 100 %, la médiane marquée d'un trait. */
function Bar({ interval }: { interval: Interval }) {
  const [low, middle, high] = [interval.low, interval.middle, interval.high].map(percentAt);
  return (
    <svg viewBox={`0 0 ${viewBox.width} 36`} aria-hidden="true" focusable="false" className="h-auto w-full">
      <line x1={percentAt(0)} y1="18" x2={percentAt(1)} y2="18" stroke="var(--line)" strokeWidth="2" />
      <rect
        x={low.toFixed(2)}
        y="8"
        width={Math.max(4, high - low).toFixed(2)}
        height="20"
        fill="var(--accent-soft)"
        stroke="var(--accent)"
        strokeWidth="2"
      />
      <line x1={middle.toFixed(2)} y1="2" x2={middle.toFixed(2)} y2="34" stroke="var(--ink)" strokeWidth="3" />
    </svg>
  );
}

/** Les deux intervalles à 90 % de la part de l'eau, avant et après la décision ; valeurs écrites. */
export function IntervalFigure({
  before,
  after,
  texts,
  locale,
}: {
  before: Interval;
  after: Interval;
  texts: IntervalTexts;
  locale: Locale;
}) {
  return (
    <figure className="m-0 grid grid-cols-[minmax(0,1fr)] gap-4">
      <figcaption className="font-semibold">{texts.title}</figcaption>
      <ul className="grid gap-4">
        {(
          [
            [texts.before, before],
            [texts.after, after],
          ] as const
        ).map(([label, interval]) => (
          <li key={label} data-interval="">
            <p>{label}</p>
            <p className="font-semibold tabular-nums">{intervalText(interval, texts.value)}</p>
            <Bar interval={interval} />
          </li>
        ))}
      </ul>
      <svg
        viewBox={`0 0 ${viewBox.width} 30`}
        aria-hidden="true"
        focusable="false"
        className="-mt-3 h-auto w-full fill-ink-muted text-[22px] min-[480px]:text-[16px] lg:text-[13px]"
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={percentAt(tick / 100)} y1="0" x2={percentAt(tick / 100)} y2="6" stroke="var(--ink-muted)" />
            <text x={percentAt(tick / 100)} y="6" dy="1em" textAnchor="middle">
              {formatPercent(tick, locale)}
            </text>
          </g>
        ))}
      </svg>
    </figure>
  );
}
