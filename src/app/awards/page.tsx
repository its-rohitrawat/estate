import type { Metadata } from "next";
import {
  EnquireStrip,
  PageHero,
  Section,
  SectionHead,
} from "@/components/site/ui";
import Reveal from "@/components/site/Reveal";

export const metadata: Metadata = {
  title: "Awards",
  description:
    "Recognition for design, masterplanning and delivery at Aarize Group.",
};

const AWARDS = [
  ["2026", "Township of the Year — North", "Karnelya, Sector 34, Karnal"],
  [
    "2026",
    "Excellence in Commercial Masterplanning",
    "South Drive, Sector 69, Gurugram",
  ],
  [
    "2026",
    "Retail Project of the Year (Under Development)",
    "Aarize The Tessoro, Sector 114",
  ],
  ["2024", "Developer of the Year — Emerging", "Aarize Group"],
  ["2024", "Best SCO Development", "South Drive, Southern Peripheral Road"],
  ["2022", "Landmark Commercial Project", "Spaze Grand Central 114"],
];

export default function Page() {
  return (
    <>
      <PageHero
        eyebrow="Awards"
        title="A shelf that argues for the practice"
        lede="Recognition matters mainly as evidence. These are the projects the juries looked at."
        image="/renders/aerial-night.webp"
        small
      />
      <Section>
        <div className="shell">
          <SectionHead eyebrow="Recognition" title="Awards and citations" />
          <ol className="mt-12">
            {AWARDS.map(([year, title, project], i) => (
              <Reveal key={title} delay={i * 60}>
                <li className="grid grid-cols-[4rem_1fr] items-baseline gap-6 border-t border-bone/12 py-7 transition-colors hover:border-bronze/50 md:grid-cols-[5rem_1fr_18rem]">
                  <span className="display text-xl text-bronze">{year}</span>
                  <h3 className="display text-2xl text-bone">{title}</h3>
                  <p className="col-start-2 text-sm text-bone/45 md:col-start-3 md:text-right">
                    {project}
                  </p>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>
      </Section>
      <EnquireStrip />
    </>
  );
}
