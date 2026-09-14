import Image from "next/image";
import Link from "next/link";
import Masterplan from "@/components/masterplan/Masterplan";
import PlotSchedule from "@/components/masterplan/PlotSchedule";
import Reveal from "@/components/site/Reveal";
import {
  ArrowLink,
  EnquireStrip,
  ProjectCard,
  Section,
  SectionHead,
} from "@/components/site/ui";
import { SITE as MODEL, SITE_STATS } from "@/lib/siteModel";
import { DIFFERENCE, PILLARS, PROJECTS, TIMELINE } from "@/lib/site";

export const metadata = {
  title: "Aarize Group — the masterplan, live in 3D",
  description:
    "Walk the Aarize masterplan in the browser: 41 plots, blocks A to E, storey heights and plot areas, modelled straight from the architect's site-plan drawing.",
};

const CATEGORIES = [
  {
    href: "/residential",
    label: "Residential",
    copy: "Elite homes in the Millennium City, where luxury is in the details others overlook.",
    image: "/renders/central-court-night.webp",
  },
  {
    href: "/commercial",
    label: "Commercial",
    copy: "SCO plots and workspaces on Gurugram's fastest-consolidating corridors.",
    image: "/renders/road-day-02.webp",
  },
  {
    href: "/retail",
    label: "Retail",
    copy: "Open-air destinations built for flagship houses and the connoisseur.",
    image: "/renders/corridor-day.webp",
  },
  {
    href: "/township",
    label: "Township",
    copy: "Plotted developments planned around how a place will actually be lived in.",
    image: "/renders/aerial-day.webp",
  },
];

const FIGURES = [
  {
    k: "Plots",
    v: SITE_STATS.plots.toString(),
    n: `${SITE_STATS.scoPlots} SCO, 2 service`,
  },
  { k: "Rows", v: "A — E", n: "Five frontage rows" },
  {
    k: "Plot area",
    v: SITE_STATS.plotArea.toLocaleString(),
    n: "m², summed from the drawing",
  },
  {
    k: "Licensed envelope",
    v: SITE_STATS.builtUp.toLocaleString(),
    n: "m² at basement + ground + four",
  },
  {
    k: "Site extent",
    v: `${SITE_STATS.siteWidth} × ${SITE_STATS.siteDepth}`,
    n: `m, about ${SITE_STATS.extentAcres} acres`,
  },
  {
    k: "Plot range",
    v: `${SITE_STATS.smallest} — ${SITE_STATS.largest}`,
    n: "m², smallest to largest",
  },
];

const PROVENANCE = [
  [
    "Read, not redrawn",
    "The 41 plot boundaries, 59 road runs and every annotation come out of the architect's DWG with libredwg. Nothing was traced by hand, so the model cannot drift from the drawing.",
  ],
  [
    "Clad in its own renders",
    "The facades, roofs, paving and lawn are cropped out of the project's TIFF visualisations, so the model and the render library show the same building rather than two versions of it.",
  ],
  [
    "Measured, not impressionistic",
    "Areas are computed from the polygons in metres. Heights are the licensed basement-plus-ground-plus-four envelope at a 3.5 m floor-to-floor. Every number on this page is derived, not written.",
  ],
  [
    "Yours to interrogate",
    "Switch to Plan to read the drawing flat with its road widths and setbacks. Switch to Night to see the envelope occupied. Filter to one row. Click any plot for its record.",
  ],
];

export default function Home() {
  return (
    <>
      {/* ================= HERO: the masterplan ================= */}
      <section className="relative flex min-h-[100svh] flex-col overflow-hidden pt-[72px]">
        <Masterplan
          className="absolute inset-x-0 top-[72px] bottom-0"
          canvasClassName="absolute inset-x-0 top-[42%] bottom-[16%] lg:inset-0"
        />

        {/* keeps the headline legible over the measured grid */}
        <div className="pointer-events-none absolute inset-0 z-[5] bg-[radial-gradient(85%_70%_at_-8%_26%,rgba(11,11,12,0.96)_0%,rgba(11,11,12,0.82)_30%,rgba(11,11,12,0.3)_52%,transparent_70%)]" />

        {/* copy sits top-left, clear of the readout and the control panel */}
        <div className="pointer-events-none relative z-20 pt-10 sm:pt-16">
          <div className="shell">
            <div className="max-w-xl">
              <p className="eyebrow">
                Aarize Group · Masterplan · Sector 69, Gurugram
              </p>
              <h1 className="display mt-5 text-[clamp(2.2rem,5vw,4.2rem)] text-bone">
                Walk the plan
                <br />
                <span className="text-bronze italic">before</span> it is built.
              </h1>
              <p className="lede mt-5 max-w-sm">
                Boundaries measured off the architect&apos;s drawing, facades
                lifted from the project&apos;s own visuals. {SITE_STATS.plots}{" "}
                plots, exactly as licensed.
              </p>
              <div className="pointer-events-auto mt-7 flex flex-wrap gap-4">
                <Link
                  href="/commercial/south-drive"
                  className="group inline-flex items-center gap-3 bg-bronze px-6 py-3.5 text-[0.72rem] tracking-[0.2em] text-ink uppercase transition-colors duration-300 hover:bg-bone"
                >
                  South Drive
                  <svg
                    width="16"
                    height="8"
                    viewBox="0 0 16 8"
                    fill="none"
                    aria-hidden
                    className="transition-transform duration-300 group-hover:translate-x-1"
                  >
                    <path
                      d="M0 4h14M10.5 0.5L14.5 4l-4 3.5"
                      stroke="currentColor"
                      strokeWidth="1"
                    />
                  </svg>
                </Link>
                <a
                  href="#schedule"
                  className="inline-flex items-center gap-3 border border-bone/25 px-6 py-3.5 text-[0.72rem] tracking-[0.2em] text-bone uppercase transition-colors duration-300 hover:border-bronze hover:text-bronze"
                >
                  Plot schedule
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================= the figures ================= */}
      <Section className="border-t border-bone/10">
        <div className="shell">
          <SectionHead
            eyebrow="Derived from the drawing"
            title={
              <>
                Every number on this page{" "}
                <span className="text-bone/35">is computed.</span>
              </>
            }
            lede="No rounded marketing figures. These come from the polygons in the site plan, measured in metres."
          />
          <dl className="mt-14 grid gap-px border border-bone/10 bg-bone/10 sm:grid-cols-2 lg:grid-cols-3">
            {FIGURES.map((f, i) => (
              <Reveal key={f.k} delay={i * 60}>
                <div className="h-full bg-ink p-7">
                  <dt className="font-mono text-[0.58rem] tracking-[0.2em] text-bronze uppercase">
                    {f.k}
                  </dt>
                  <dd className="display mt-4 text-[clamp(1.9rem,3vw,2.6rem)] leading-none text-bone">
                    {f.v}
                  </dd>
                  <dd className="mt-3 font-mono text-[0.6rem] tracking-[0.12em] text-bone/35 uppercase">
                    {f.n}
                  </dd>
                </div>
              </Reveal>
            ))}
          </dl>
        </div>
      </Section>

      {/* ================= provenance ================= */}
      <Section className="border-t border-bone/10 bg-ink-2">
        <div className="shell grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <SectionHead
              eyebrow="How the model exists"
              title="Straight off the CAD file"
            />
            <Reveal delay={120}>
              <p className="mt-8 border border-bone/12 p-5 font-mono text-[0.6rem] leading-relaxed tracking-[0.1em] break-all text-bone/40 uppercase">
                {MODEL.meta.source}
                <br />
                {MODEL.meta.extractedBy}
                <br />
                {MODEL.plots.length} plots · {MODEL.roads.length} road runs ·{" "}
                {MODEL.notes.length} annotations
              </p>
            </Reveal>
          </div>
          <div className="lg:col-span-7 lg:col-start-6">
            <ol>
              {PROVENANCE.map(([k, v], i) => (
                <Reveal key={k} delay={i * 80}>
                  <li className="grid grid-cols-[2.6rem_1fr] gap-5 border-t border-bone/12 py-7">
                    <span className="display text-xl text-bronze">
                      0{i + 1}
                    </span>
                    <div>
                      <h3 className="display text-2xl text-bone">{k}</h3>
                      <p className="mt-3 text-sm leading-relaxed text-bone/55">
                        {v}
                      </p>
                    </div>
                  </li>
                </Reveal>
              ))}
            </ol>
          </div>
        </div>
      </Section>

      {/* ================= plot schedule ================= */}
      <Section id="schedule" className="border-t border-bone/10">
        <div className="shell">
          <div className="flex flex-wrap items-end justify-between gap-8">
            <SectionHead
              eyebrow="Plot schedule"
              title="All forty-one, by row"
              lede="Areas as drawn. Availability moves; call the number and we will tell you what is left."
            />
            <Reveal delay={120}>
              <ArrowLink href="/contact">Check availability</ArrowLink>
            </Reveal>
          </div>
          <div className="mt-14">
            <PlotSchedule />
          </div>
        </div>
      </Section>

      {/* ================= categories ================= */}
      <Section className="border-t border-bone/10">
        <div className="shell">
          <SectionHead
            eyebrow="Being part of the Aarize community"
            title={
              <>
                Four ways in.{" "}
                <span className="text-bone/35">One standard.</span>
              </>
            }
            lede="The opulence within the residential sphere is confined to identical offerings, designs and planning. We start somewhere else — with the site, the light, and the life the place is meant to hold."
          />
          <div className="mt-14 grid gap-px border border-bone/10 bg-bone/10 sm:grid-cols-2 lg:grid-cols-4">
            {CATEGORIES.map((c, i) => (
              <Reveal key={c.href} delay={i * 80}>
                <Link
                  href={c.href}
                  className="group relative flex h-full min-h-[22rem] flex-col justify-end overflow-hidden bg-ink p-7"
                >
                  <Image
                    src={c.image}
                    alt=""
                    fill
                    sizes="(max-width: 640px) 100vw, 25vw"
                    className="object-cover opacity-40 transition-all duration-[1.2s] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105 group-hover:opacity-60"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/60 to-transparent" />
                  <div className="relative">
                    <span className="font-mono text-[0.6rem] tracking-[0.24em] text-bronze uppercase">
                      0{i + 1}
                    </span>
                    <h3 className="display mt-3 text-3xl text-bone">
                      {c.label}
                    </h3>
                    <p className="mt-3 min-h-[4.5rem] text-sm leading-relaxed text-bone/60">
                      {c.copy}
                    </p>
                    <span className="mt-5 inline-block font-mono text-[0.6rem] tracking-[0.2em] text-bone/40 uppercase transition-colors group-hover:text-bronze">
                      Explore →
                    </span>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </Section>

      {/* ================= projects ================= */}
      <Section className="border-t border-bone/10">
        <div className="shell">
          <div className="flex flex-wrap items-end justify-between gap-8">
            <SectionHead
              eyebrow="The future of living"
              title="Our visionary developments"
            />
            <Reveal delay={120}>
              <ArrowLink href="/project-documents">All documents</ArrowLink>
            </Reveal>
          </div>
          <div className="mt-14 grid gap-10 md:grid-cols-2 lg:gap-14">
            {PROJECTS.map((p, i) => (
              <div key={p.slug} className={i === 0 ? "md:col-span-2" : ""}>
                <ProjectCard p={p} />
              </div>
            ))}
          </div>
        </div>
      </Section>

      {/* ================= 40 years ================= */}
      <Section className="border-t border-bone/10 bg-ink-2">
        <div className="shell grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SectionHead
              eyebrow="Shaping the way for over 40 years"
              title={
                <>
                  1979 <span className="text-bone/30">—</span> 2026
                </>
              }
              lede="Four decades of land, licences and delivery in and around Gurugram. The portfolio is the argument."
            />
          </div>
          <ol className="lg:col-span-7">
            {TIMELINE.map((t, i) => (
              <Reveal key={t.year} delay={i * 60}>
                <li className="group grid grid-cols-[4.5rem_1fr] gap-6 border-t border-bone/12 py-6 transition-colors hover:border-bronze/50">
                  <span className="display text-2xl text-bronze">{t.year}</span>
                  <p className="text-sm leading-relaxed text-bone/60 transition-colors group-hover:text-bone/85">
                    {t.text}
                  </p>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>
      </Section>

      {/* ================= pillars ================= */}
      <Section className="border-t border-bone/10">
        <div className="shell">
          <SectionHead
            eyebrow="Crafting elite living"
            title="The Aarize difference"
            lede="True luxury is found in the details that others overlook."
            align="center"
          />
          <div className="mt-16 grid gap-px border border-bone/10 bg-bone/10 md:grid-cols-3">
            {PILLARS.map((p, i) => (
              <Reveal key={p.k} delay={i * 90}>
                <div className="h-full bg-ink p-8 lg:p-10">
                  <span className="font-mono text-[0.6rem] tracking-[0.24em] text-bronze uppercase">
                    0{i + 1}
                  </span>
                  <h3 className="display mt-4 text-2xl text-bone">{p.k}</h3>
                  <p className="mt-4 text-sm leading-relaxed text-bone/55">
                    {p.v}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
          <Reveal delay={180}>
            <ul className="mt-12 grid gap-x-10 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
              {DIFFERENCE.map((d) => (
                <li
                  key={d}
                  className="flex items-center gap-3 border-b border-bone/8 pb-4 text-sm text-bone/65"
                >
                  <span className="h-1 w-1 shrink-0 rounded-full bg-bronze" />
                  {d}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </Section>

      {/* ================= full-bleed render ================= */}
      <Reveal>
        <div className="relative h-[58vh] min-h-[22rem] w-full overflow-hidden">
          <Image
            src="/renders/aerial-night.webp"
            alt="Aerial view of an Aarize development at night"
            fill
            sizes="100vw"
            className="object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-transparent to-ink/40" />
          <div className="shell absolute inset-x-0 bottom-10">
            <p className="eyebrow">
              Redefining opulence in the Millennium City
            </p>
            <p className="display mt-3 max-w-2xl text-[clamp(1.6rem,3.4vw,2.8rem)] text-bone">
              We specify for the twentieth year, not the first.
            </p>
          </div>
        </div>
      </Reveal>

      <EnquireStrip />
    </>
  );
}
