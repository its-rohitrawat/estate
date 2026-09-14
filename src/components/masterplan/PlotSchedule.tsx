import { BLOCKS, SITE } from "@/lib/siteModel";
import Reveal from "@/components/site/Reveal";

/**
 * Every plot the drawing contains, grouped by row. Server rendered, so the
 * schedule is in the HTML whether or not the 3D model ever loads.
 */
export default function PlotSchedule() {
  return (
    <div className="space-y-12">
      {BLOCKS.map((b, bi) => {
        const plots = SITE.plots.filter((p) => p.block === b.block);
        return (
          <Reveal key={b.block} delay={bi * 60}>
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-bone/20 pb-3">
                <h3 className="display text-2xl text-bone">
                  {b.label}
                  <span className="ml-3 font-mono text-[0.62rem] tracking-[0.16em] text-bronze uppercase">
                    {b.count} {b.count === 1 ? "plot" : "plots"}
                  </span>
                </h3>
                <p className="font-mono text-[0.62rem] tracking-[0.14em] text-bone/40 uppercase">
                  {b.area.toLocaleString()} m² · {b.minArea}–{b.maxArea} m² each
                  · {b.floors} storey{b.floors > 1 ? "s" : ""}
                </p>
              </div>
              <ul className="mt-4 grid grid-cols-2 border-t border-l border-bone/10 sm:grid-cols-3 lg:grid-cols-5">
                {plots.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-baseline justify-between gap-3 border-r border-b border-bone/10 px-4 py-3"
                  >
                    <span className="font-mono text-[0.72rem] tracking-[0.1em] text-bone/85">
                      {p.id}
                    </span>
                    <span className="font-mono text-[0.62rem] text-bone/40">
                      {p.area} m²
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        );
      })}
    </div>
  );
}
