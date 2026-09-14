import type { Metadata } from "next";
import { CardGrid } from "@/components/site/blocks";
import {
  EnquireStrip,
  PageHero,
  Section,
  SectionHead,
} from "@/components/site/ui";

export const metadata: Metadata = {
  title: "Events",
  description:
    "Channel partner meets, launches and site events from Aarize Group.",
};

const EVENTS = [
  {
    tag: "Channel Partners",
    date: "2026",
    title: "Channel Partner Meets",
    copy: "A running series across north India for the partner network behind the group's launches.",
    href: "/events/channel-partner-meets",
    image: "/renders/central-court-night.webp",
  },
  {
    tag: "Launch",
    date: "January 2026",
    title: "Karnelya launch, Karnal",
    copy: "First phase release of the European-inspired plotted township in Sector 34.",
    href: "/township/karnelya",
    image: "/renders/aerial-day.webp",
  },
  {
    tag: "Celebration",
    date: "2026",
    title: "Group celebrations",
    copy: "Festivals, milestones and the occasional reason to close the drawing office early.",
    href: "/celebration",
    image: "/renders/fountain-day.webp",
  },
];

export default function Page() {
  return (
    <>
      <PageHero
        eyebrow="Events"
        title="Where the group shows up"
        lede="Partner meets, launches and site days."
        image="/renders/central-court-night.webp"
        small
      />
      <Section>
        <div className="shell">
          <SectionHead eyebrow="Calendar" title="Recent and running" />
          <div className="mt-12">
            <CardGrid items={EVENTS} />
          </div>
        </div>
      </Section>
      <EnquireStrip />
    </>
  );
}
