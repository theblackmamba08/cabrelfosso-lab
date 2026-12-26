import { PageSection } from "@/components/page-section";
import type { Messages } from "@/i18n/messages/fr";

type Study = Messages["demos"]["cholera"]["study"];

/** « Ce que montrent 100 épidémies simulées » : le tableau du dépôt de référence (`results/study.json`). */
export function CholeraStudy({ study }: { study: Study }) {
  const [observed, ...outbreaks] = study.columns;
  return (
    <PageSection id="cent-epidemies" title={study.title}>
      <div className="grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-6">
        <p>{study.intro}</p>
        {/* Le tableau défile dans son cadre, au clavier aussi : la page, elle, ne défile pas. */}
        <div role="region" aria-label={study.title} tabIndex={0} className="max-w-full overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">{study.title}</caption>
            <thead>
              <tr>
                {[observed, ...outbreaks].map((column) => (
                  <th key={column} scope="col" className="border-b border-line px-3 py-2 align-bottom font-semibold">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {study.rows.map(([label, ...cells]) => (
                <tr key={label}>
                  <th scope="row" className="border-b border-line px-3 py-2 font-normal">
                    {label}
                  </th>
                  {cells.map((cell, index) => (
                    <td key={index} className="border-b border-line px-3 py-2 whitespace-nowrap tabular-nums">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="first-letter:uppercase">{study.conclusion}</p>
      </div>
    </PageSection>
  );
}
