import type { Metadata } from "next";
import { CardGrid } from "@/components/site/blocks";
import {
  EnquireStrip,
  PageHero,
  Section,
  SectionHead,
} from "@/components/site/ui";
import Reveal from "@/components/site/Reveal";

export const metadata: Metadata = {
  title: "Career",
  description: "Open roles and how hiring works at Aarize Group.",
};

const ROLES = [
  {
    tag: "Design",
    date: "Gurugram",
    title: "Senior Architect — Masterplanning",
    copy: "Lead masterplan packages from concept through DTCP submission. Eight years plus on plotted and mixed-use work.",
  },
  {
    tag: "Projects",
    date: "Gurugram / Karnal",
    title: "Project Manager — Township Delivery",
    copy: "Own site delivery for a plotted township: contractors, milestones, quality gates.",
  },
  {
    tag: "Sales",
    date: "Gurugram",
    title: "Manager — Channel Partner Sales",
    copy: "Grow and service the partner network across north India.",
  },
  {
    tag: "Liaison",
    date: "Panchkula / Gurugram",
    title: "Manager — Approvals & Liaison",
    copy: "Run RERA, DTCP and utility approvals end to end.",
  },
  {
    tag: "Marketing",
    date: "Gurugram",
    title: "Brand & Content Lead",
    copy: "Own the voice across campaigns, launches and the newsletter.",
  },
  {
    tag: "Finance",
    date: "Gurugram",
    title: "Analyst — Land & Feasibility",
    copy: "Underwrite land opportunities and build the case for or against them.",
  },
];

export default function Page() {
  return (
    <>
      <PageHero
        eyebrow="Career"
        title="Work on things that stand for forty years"
        lede="We hire people who would rather solve the hard version of a problem. Send a portfolio, not a cover letter."
        image="/renders/corridor-day.webp"
        small
      />

      <Section>
        <div className="shell grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <SectionHead
              eyebrow="How we hire"
              title="Three conversations, no riddles"
            />
            <Reveal delay={90}>
              <ol className="mt-10 space-y-8">
                {[
                  [
                    "A conversation about your work",
                    "You walk us through something you built and why you made the calls you made.",
                  ],
                  [
                    "A conversation about ours",
                    "You meet the team you would join and see the live drawings or the live site.",
                  ],
                  [
                    "A conversation about terms",
                    "Compensation, start date, and what the first ninety days look like.",
                  ],
                ].map(([k, v], i) => (
                  <li
                    key={k}
                    className="grid grid-cols-[2.5rem_1fr] gap-5 border-t border-bone/12 pt-5"
                  >
                    <span className="display text-xl text-bronze">
                      0{i + 1}
                    </span>
                    <div>
                      <h3 className="display text-xl text-bone">{k}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-bone/55">
                        {v}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </Reveal>
          </div>
          <div className="lg:col-span-4 lg:col-start-9">
            <Reveal delay={140}>
              <div className="border border-bone/12 p-7">
                <p className="eyebrow">Apply</p>
                <p className="mt-4 text-sm leading-relaxed text-bone/60">
                  Send your portfolio and a short note about the work you want
                  to do next.
                </p>
                <a
                  href="mailto:crm@aarize.in?subject=Application"
                  className="mt-6 inline-block text-sm text-bronze underline underline-offset-4"
                >
                  crm@aarize.in
                </a>
              </div>
            </Reveal>
          </div>
        </div>
      </Section>

      <Section className="border-t border-bone/10">
        <div className="shell">
          <SectionHead eyebrow="Open roles" title="Currently hiring" />
          <div className="mt-12">
            <CardGrid items={ROLES} />
          </div>
        </div>
      </Section>

      <EnquireStrip />
    </>
  );
}
