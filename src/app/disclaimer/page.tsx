import type { Metadata } from "next";
import Link from "next/link";
import { Prose } from "@/components/site/blocks";
import { PageHero, Section } from "@/components/site/ui";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Disclaimer",
  description: "Terms on which this website and its contents are provided.",
  robots: { index: false, follow: true },
};

export default function Page() {
  return (
    <>
      <PageHero eyebrow="Legal" title="Disclaimer" small />
      <Section>
        <div className="shell">
          <Prose>
            <p>
              This website is provided for general information about{" "}
              {SITE.legal} and its developments. By accessing it you acknowledge
              the terms set out below.
            </p>

            <h2>No offer or contract</h2>
            <p>
              Nothing on this website constitutes an offer, an invitation to
              offer, or a contract of any kind. No booking, allotment or sale is
              made on the basis of the material published here. Any transaction
              is governed exclusively by the agreement for sale executed between
              the parties.
            </p>

            <h2>Artistic impressions</h2>
            <p>
              All images, renders, walkthroughs, landscaping, furniture,
              fittings and people shown on this website are artistic impressions
              created for illustration. They are not a representation of the
              completed development and are subject to change, approval and the
              discretion of the competent authority.
            </p>

            <h2>Specifications and areas</h2>
            <p>
              Plans, layouts, dimensions, areas, specifications and amenities
              are indicative and subject to variation and statutory approval.
              Areas marked with an asterisk are approximate. Recipients should
              verify all particulars independently before relying on them.
            </p>

            <h2>RERA</h2>
            <p>
              Each project is registered with the relevant real estate
              regulatory authority where registration is required. Registration
              numbers are published on each project page and in{" "}
              <Link href="/project-documents">Project Documents</Link>.
              Prospective purchasers are advised to inspect the registered
              particulars on the authority&apos;s portal.
            </p>

            <h2>Third-party content</h2>
            <p>
              Links to third-party websites are provided for convenience. We do
              not control and are not responsible for their content or
              practices.
            </p>

            <h2>Intellectual property</h2>
            <p>
              All marks, logos, drawings and content on this website belong to{" "}
              {SITE.legal} or its licensors and may not be reproduced without
              written permission.
            </p>

            <h2>Contact</h2>
            <p>
              Questions about this notice may be sent to{" "}
              <a href="mailto:crm@aarize.in">crm@aarize.in</a> or to our
              registered office at {SITE.address}.
            </p>
          </Prose>
        </div>
      </Section>
    </>
  );
}
