import type { Metadata } from "next";
import { CardGrid } from "@/components/site/blocks";
import {
  EnquireStrip,
  PageHero,
  Section,
  SectionHead,
} from "@/components/site/ui";

export const metadata: Metadata = {
  title: "Media & News",
  description: "News, coverage and announcements from Aarize Group.",
};

const NEWS = [
  {
    tag: "Launch",
    date: "January 2026",
    title: "Karnelya registered with HRERA and opened for sale",
    copy: "HRERA-PKL-KRL-831-2026 covers 9.4166 acres in Sector 34, Karnal. The first phase of the European-inspired plotted township is now released.",
    href: "/township/karnelya",
    image: "/renders/aerial-day.webp",
  },
  {
    tag: "Coverage",
    date: "2026",
    title: "Why Gurugram's SCO corridor keeps absorbing supply",
    copy: "South Drive's frontage on the Southern Peripheral Road puts it inside a catchment of more than 200,000 families.",
    href: "/commercial/south-drive",
    image: "/renders/road-day-02.webp",
  },
  {
    tag: "Announcement",
    date: "2024",
    title: "Aarize The Tessoro breaks ground on the Dwarka Expressway",
    copy: "An ultra-luxury retail destination in Sector 114, planned as an open-air promenade rather than a sealed mall.",
    href: "/retail/thetessoro",
    image: "/renders/central-court-day.webp",
  },
  {
    tag: "Recognition",
    date: "2026",
    title: "Design and delivery awards across the portfolio",
    copy: "Recognition for the masterplanning and execution practice.",
    href: "/awards",
  },
  {
    tag: "Event",
    date: "2026",
    title: "Channel Partner Meets across north India",
    copy: "The partner network behind a sold-out first phase at South Drive.",
    href: "/events/channel-partner-meets",
  },
  {
    tag: "Newsletter",
    date: "July 2026",
    title: "Aarize Newsletter — July edition",
    copy: "Construction progress, approvals and launches, in one page.",
    href: "/newsletter",
  },
];

export default function Page() {
  return (
    <>
      <PageHero
        eyebrow="Media"
        title="What the group is doing, in its own words"
        lede="Launches, approvals, coverage and recognition. For press enquiries, write to crm@aarize.in."
        image="/renders/aerial-night.webp"
        small
      />
      <Section>
        <div className="shell">
          <SectionHead eyebrow="Latest" title="News & coverage" />
          <div className="mt-12">
            <CardGrid items={NEWS} />
          </div>
        </div>
      </Section>
      <EnquireStrip />
    </>
  );
}
