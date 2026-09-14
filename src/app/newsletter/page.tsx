import type { Metadata } from "next";
import SubscribeForm from "@/components/site/SubscribeForm";
import { CardGrid } from "@/components/site/blocks";
import { PageHero, Section, SectionHead } from "@/components/site/ui";

export const metadata: Metadata = {
  title: "Newsletter",
  description: "Subscribe to get the latest updates from Aarize Group.",
};

const EDITIONS = [
  {
    tag: "Edition",
    date: "July 2026",
    title: "Karnelya opens, South Drive tops out",
    copy: "Launch of the Karnal township, plus construction progress on the SPR.",
  },
  {
    tag: "Edition",
    date: "April 2026",
    title: "Approvals, absorption and the SCO corridor",
    copy: "Where Gurugram's commercial demand actually sat this quarter.",
  },
  {
    tag: "Edition",
    date: "January 2026",
    title: "The year ahead",
    copy: "What the group has in the pipeline across four categories.",
  },
];

export default function Page() {
  return (
    <>
      <PageHero
        eyebrow="Newsletter"
        title="Subscribe to get the latest updates from Aarize Group"
        lede="One email a quarter: launches, approvals, construction progress. No sales calls attached."
        image="/renders/fountain-day.webp"
        small
      />
      <Section>
        <div className="shell grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SectionHead eyebrow="Sign up" title="Join the list" />
            <div className="mt-8">
              <SubscribeForm />
            </div>
          </div>
          <div className="lg:col-span-6 lg:col-start-7">
            <SectionHead eyebrow="Archive" title="Past editions" />
            <div className="mt-8">
              <CardGrid items={EDITIONS} cols={2} />
            </div>
          </div>
        </div>
      </Section>
    </>
  );
}
