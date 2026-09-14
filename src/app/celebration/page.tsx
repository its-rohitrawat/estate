import type { Metadata } from "next";
import { ImageStrip } from "@/components/site/blocks";
import {
  EnquireStrip,
  PageHero,
  Section,
  SectionHead,
} from "@/components/site/ui";
import { GALLERY } from "@/lib/site";

export const metadata: Metadata = {
  title: "Celebration",
  description: "Festivals, milestones and group celebrations at Aarize.",
};

export default function Page() {
  return (
    <>
      <PageHero
        eyebrow="Celebration"
        title="The reasons we close the office early"
        lede="Festivals, handovers, topping out, and the odd birthday that turns into an afternoon."
        image="/renders/fountain-day.webp"
        small
      />
      <Section>
        <div className="shell">
          <SectionHead eyebrow="Gallery" title="Through the year" />
        </div>
        <div className="mt-12">
          <ImageStrip items={GALLERY} />
        </div>
      </Section>
      <EnquireStrip />
    </>
  );
}
