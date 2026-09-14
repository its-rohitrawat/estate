import type { Metadata } from "next";
import { CardGrid } from "@/components/site/blocks";
import {
  EnquireStrip,
  PageHero,
  Section,
  SectionHead,
} from "@/components/site/ui";

export const metadata: Metadata = {
  title: "Blogs",
  description: "Notes on real estate, design and delivery from Aarize Group.",
};

const POSTS = [
  {
    tag: "Investment",
    date: "2026",
    title: "What an SCO plot actually buys you",
    copy: "Freehold land, a DTCP-approved envelope and the right to choose your tenant. The trade-offs against a strata-titled floor, spelled out.",
    image: "/renders/road-day-03.webp",
  },
  {
    tag: "Design",
    date: "2026",
    title: "Why we keep the courts open to the sky",
    copy: "Sealed atria are cheaper to condition and worse to stand in. A note on why The Tessoro is planned as a promenade.",
    image: "/renders/corridor-day.webp",
  },
  {
    tag: "Planning",
    date: "2026",
    title: "Streets scaled to the walker",
    copy: "How an experience-driven masterplan changes plot economics — and why Karnelya accepts that cost.",
    image: "/renders/aerial-day.webp",
  },
  {
    tag: "Market",
    date: "2026",
    title: "The Dwarka Expressway, five years on",
    copy: "Connectivity arrived before the catchment did. What that has meant for retail on Sector 114.",
    image: "/renders/central-court-night.webp",
  },
  {
    tag: "Specification",
    date: "2026",
    title: "Specifying for the twentieth year",
    copy: "The finishes that look identical on handover day and separate a decade later.",
    image: "/renders/fountain-day.webp",
  },
  {
    tag: "Delivery",
    date: "2026",
    title: "Forty years of approvals in Haryana",
    copy: "What a licence file teaches you about timelines that a brochure never will.",
    image: "/renders/gate-day.webp",
  },
];

export default function Page() {
  return (
    <>
      <PageHero
        eyebrow="Blogs"
        title="Notes from the practice"
        lede="Design, planning, approvals and the market — written by the people doing the work."
        image="/renders/road-day-03.webp"
        small
      />
      <Section>
        <div className="shell">
          <SectionHead eyebrow="Reading" title="Recent writing" />
          <div className="mt-12">
            <CardGrid items={POSTS} />
          </div>
        </div>
      </Section>
      <EnquireStrip />
    </>
  );
}
