import type { Metadata } from "next";
import { ImageStrip } from "@/components/site/blocks";
import {
  EnquireStrip,
  PageHero,
  Section,
  SectionHead,
} from "@/components/site/ui";
import Reveal from "@/components/site/Reveal";
import { GALLERY } from "@/lib/site";

export const metadata: Metadata = {
  title: "Life at Aarize",
  description: "Culture, people and the way work happens at Aarize Group.",
};

const VALUES = [
  [
    "Argue with the drawing",
    "Anyone can challenge a decision, including the one that has already been approved. The drawing is not the boss.",
  ],
  [
    "Own the site",
    "Whoever holds a milestone holds it end to end. Escalation is welcome; hand-washing is not.",
  ],
  [
    "Specify for year twenty",
    "We ask what a finish looks like after a decade of monsoons, not after a photoshoot.",
  ],
  ["Answer the phone", "A customer relations function that actually relates."],
];

export default function Page() {
  return (
    <>
      <PageHero
        eyebrow="Life at Aarize"
        title="A practice, not a pipeline"
        lede="Four decades in, the group still runs like a studio: small teams, short lines, and an argument welcomed if it improves the plan."
        image="/renders/fountain-day.webp"
        small
      />

      <Section>
        <div className="shell">
          <SectionHead eyebrow="How we work" title="Four habits" />
          <div className="mt-12 grid gap-px border border-bone/10 bg-bone/10 md:grid-cols-2">
            {VALUES.map(([k, v], i) => (
              <Reveal key={k} delay={i * 70}>
                <div className="h-full bg-ink p-8 lg:p-10">
                  <span className="text-[0.6rem] tracking-[0.24em] text-bronze uppercase">
                    0{i + 1}
                  </span>
                  <h3 className="display mt-4 text-2xl text-bone">{k}</h3>
                  <p className="mt-4 text-sm leading-relaxed text-bone/55">
                    {v}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </Section>

      <Section className="border-t border-bone/10">
        <div className="shell">
          <SectionHead
            eyebrow="Around the group"
            title="Where the work happens"
          />
        </div>
        <div className="mt-12">
          <ImageStrip items={GALLERY.slice(2, 8)} />
        </div>
      </Section>

      <EnquireStrip />
    </>
  );
}
