import type { Metadata } from "next";
import Link from "next/link";
import { PageHero, Section, SectionHead } from "@/components/site/ui";
import Reveal from "@/components/site/Reveal";
import { PROJECTS } from "@/lib/site";

export const metadata: Metadata = {
  title: "Project Documents",
  description:
    "RERA registrations, site plans and statutory documents for Aarize Group projects.",
};

const DOCS = [
  { k: "RERA registration certificate", n: "PDF" },
  { k: "Approved site plan", n: "PDF" },
  { k: "Environmental clearance", n: "PDF" },
  { k: "Licence and zoning plan", n: "PDF" },
];

export default function Page() {
  return (
    <>
      <PageHero
        eyebrow="Project documents"
        title="Everything on the record"
        lede="RERA registrations, approved plans and clearances, by project. Where a document is not yet issued, the page says so."
        small
      />

      <Section>
        <div className="shell space-y-16">
          {PROJECTS.map((p, pi) => (
            <Reveal key={p.slug} delay={pi * 80}>
              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-4">
                  <div>
                    <p className="eyebrow">
                      {p.category} · {p.location}
                    </p>
                    <h2 className="display mt-2 text-3xl text-bone">
                      {p.name}
                    </h2>
                  </div>
                  <Link
                    href={p.href}
                    className="text-[0.68rem] tracking-[0.2em] text-bronze uppercase underline-offset-4 hover:underline"
                  >
                    Project page
                  </Link>
                </div>

                {p.rera && (
                  <p className="mt-5 font-mono text-xs break-all text-bone/60">
                    RERA: {p.rera}
                    {p.reraNote ? ` · ${p.reraNote}` : ""}
                  </p>
                )}

                <ul className="mt-6 border-t border-bone/12">
                  {DOCS.map((d) => (
                    <li
                      key={d.k}
                      className="flex flex-wrap items-center justify-between gap-3 border-b border-bone/8 py-4 text-sm"
                    >
                      <span className="text-bone/70">{d.k}</span>
                      <span className="flex items-center gap-4">
                        <span className="font-mono text-[0.6rem] tracking-widest text-bone/30 uppercase">
                          {d.n}
                        </span>
                        <span className="text-[0.65rem] tracking-[0.18em] text-bone/35 uppercase">
                          On request
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          ))}
        </div>
      </Section>

      <Section className="border-t border-bone/10">
        <div className="shell">
          <SectionHead
            eyebrow="Requests"
            title="Ask for a document"
            lede="Write to crm@aarize.in with the project name and the document you need. Statutory documents are shared without charge."
          />
        </div>
      </Section>
    </>
  );
}
