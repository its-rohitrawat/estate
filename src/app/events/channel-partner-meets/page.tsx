import type { Metadata } from "next";
import { ImageStrip } from "@/components/site/blocks";
import {
  EnquireStrip,
  PageHero,
  Section,
  SectionHead,
  Stat,
} from "@/components/site/ui";
import Reveal from "@/components/site/Reveal";
import { GALLERY } from "@/lib/site";

export const metadata: Metadata = {
  title: "Channel Partner Meets",
  description:
    "The Aarize Group channel partner programme — meets, terms and the network behind our launches.",
};

export default function Page() {
  return (
    <>
      <PageHero
        eyebrow="Events · Channel partners"
        title="Channel Partner Meets"
        lede="The network that carried South Drive's first phase to a sold-out close, and that now carries Karnelya."
        image="/renders/road-night.webp"
      />

      <Section>
        <div className="shell">
          <Reveal>
            <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
              <Stat k="Cities" v="Gurugram · Delhi · Karnal · Chandigarh" />
              <Stat k="Format" v="Half-day, project-led" />
              <Stat k="Cadence" v="Quarterly" />
              <Stat k="Who attends" v="Principals, not juniors" />
            </dl>
          </Reveal>

          <div className="mt-20 grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <Reveal>
                <p className="display text-[clamp(1.4rem,2.4vw,2rem)] leading-snug text-bone">
                  A partner meet is worth attending only if you leave knowing
                  something you could not have read.
                </p>
              </Reveal>
              <Reveal delay={90}>
                <p className="lede mt-7">
                  So the format is project-led: current inventory, actual
                  absorption numbers, the approval position, and the
                  construction status with photographs from that week. Then the
                  commercial terms, in writing, in the room.
                </p>
              </Reveal>
              <Reveal delay={150}>
                <p className="lede mt-6">
                  Partners who want to be added to the invitation list should
                  write to our channel team with their RERA agent registration
                  and the micro-markets they cover.
                </p>
              </Reveal>
            </div>
            <div className="lg:col-span-4 lg:col-start-9">
              <Reveal delay={140}>
                <div className="border border-bone/12 p-7">
                  <p className="eyebrow">Join the network</p>
                  <a
                    href="mailto:crm@aarize.in?subject=Channel%20Partner%20Registration"
                    className="mt-4 inline-block text-sm text-bronze underline underline-offset-4"
                  >
                    crm@aarize.in
                  </a>
                  <div className="rule my-6" />
                  <p className="eyebrow">Channel desk</p>
                  <a
                    href="tel:+919464700700"
                    className="display mt-3 block text-2xl text-bone hover:text-bronze"
                  >
                    +91 9464 700 700
                  </a>
                </div>
              </Reveal>
            </div>
          </div>
        </div>
      </Section>

      <Section className="border-t border-bone/10">
        <div className="shell">
          <SectionHead eyebrow="Gallery" title="From the meets" />
        </div>
        <div className="mt-12">
          <ImageStrip items={GALLERY.slice(0, 6)} />
        </div>
      </Section>

      <EnquireStrip />
    </>
  );
}
