import type { Metadata } from "next";
import {
  EnquireStrip,
  PageHero,
  Section,
  SectionHead,
} from "@/components/site/ui";
import Reveal from "@/components/site/Reveal";
import { TIMELINE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Our People",
  description:
    "The minds behind the masterpiece — leadership and practice at Aarize Group.",
};

const DISCIPLINES = [
  {
    k: "Land & Approvals",
    v: "Four decades of licence files in Haryana. The team that knows which questions a file will be asked before it is asked.",
  },
  {
    k: "Design & Masterplanning",
    v: "In-house architects working alongside external consultants, holding the masterplan discipline through delivery.",
  },
  {
    k: "Projects & Delivery",
    v: "Site teams who own milestones and quality gates rather than reporting on them.",
  },
  {
    k: "Sales & Channel",
    v: "The partner network that carried South Drive's first phase to a sold-out close.",
  },
  {
    k: "Customer Relations",
    v: "One point of contact from booking through possession, on every project.",
  },
  {
    k: "Finance & Feasibility",
    v: "Underwriting that is willing to say no to a site.",
  },
];

export default function Page() {
  return (
    <>
      <PageHero
        eyebrow="About us"
        title="The minds behind the masterpiece"
        lede="In the right hands, vision turns into treasure. Aarize is the people who hold the drawing to its promise on site."
        image="/renders/central-court-day.webp"
        small
      />

      <Section>
        <div className="shell grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SectionHead
              eyebrow="Shaping the way for over 40 years"
              title="1979 — 2026"
              lede="The group's history is a history of land, licences and delivery in and around Gurugram."
            />
          </div>
          <ol className="lg:col-span-6 lg:col-start-7">
            {TIMELINE.map((t, i) => (
              <Reveal key={t.year} delay={i * 60}>
                <li className="grid grid-cols-[4.5rem_1fr] gap-6 border-t border-bone/12 py-6">
                  <span className="display text-2xl text-bronze">{t.year}</span>
                  <p className="text-sm leading-relaxed text-bone/60">
                    {t.text}
                  </p>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>
      </Section>

      <Section className="border-t border-bone/10 bg-ink-2">
        <div className="shell">
          <SectionHead eyebrow="Practice" title="How the work is divided" />
          <div className="mt-12 grid gap-px border border-bone/10 bg-bone/10 md:grid-cols-2 lg:grid-cols-3">
            {DISCIPLINES.map((d, i) => (
              <Reveal key={d.k} delay={i * 60}>
                <div className="h-full bg-ink p-7">
                  <h3 className="display text-xl text-bone">{d.k}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-bone/55">
                    {d.v}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </Section>

      <EnquireStrip />
    </>
  );
}
