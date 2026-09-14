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
  title: "Advertisements",
  description: "Print, outdoor and digital campaigns from Aarize Group.",
};

export default function Page() {
  return (
    <>
      <PageHero
        eyebrow="Advertisements"
        title="The campaigns"
        lede="Print, outdoor and digital work for the residential, commercial, retail and township portfolios."
        image="/renders/road-night.webp"
        small
      />
      <Section>
        <div className="shell">
          <SectionHead
            eyebrow="Creative"
            title="Work in market"
            lede="Campaign imagery is drawn from the same artistic impressions used across the project pages."
          />
        </div>
        <div className="mt-12">
          <ImageStrip items={GALLERY.slice(0, 6)} />
        </div>
      </Section>
      <EnquireStrip />
    </>
  );
}
