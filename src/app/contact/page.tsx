import type { Metadata } from "next";
import EnquiryForm from "@/components/site/EnquiryForm";
import { PageHero, Section, SectionHead } from "@/components/site/ui";
import Reveal from "@/components/site/Reveal";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Speak to the Aarize Group team about residential, commercial, retail and township projects in Gurugram and Karnal.",
};

export default function Page() {
  return (
    <>
      <PageHero
        eyebrow="Let's start the conversation"
        title="Contact us"
        lede="Site visits, floor plates, payment structures and channel-partner terms — answered in person."
        image="/renders/gate-day.webp"
        small
      />

      <Section>
        <div className="shell grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <SectionHead eyebrow="Enquiry" title="Tell us what you need" />
            <div className="mt-10">
              <EnquiryForm />
            </div>
          </div>

          <div className="lg:col-span-5 lg:col-start-8">
            <Reveal>
              <div className="border-t border-bone/12 pt-6">
                <p className="eyebrow">Corporate office</p>
                <p className="mt-3 text-sm leading-relaxed text-bone/70">
                  {SITE.address}
                </p>
              </div>
              <div className="mt-10 border-t border-bone/12 pt-6">
                <p className="eyebrow">Sales</p>
                <a
                  href={SITE.phoneHref}
                  className="display mt-3 block text-3xl text-bone transition-colors hover:text-bronze"
                >
                  {SITE.phone}
                </a>
              </div>
              <div className="mt-10 border-t border-bone/12 pt-6">
                <p className="eyebrow">Email</p>
                <div className="mt-3 space-y-1.5 text-sm">
                  {SITE.emails.map((e) => (
                    <a
                      key={e}
                      href={`mailto:${e}`}
                      className="block text-bone/70 transition-colors hover:text-bronze"
                    >
                      {e}
                    </a>
                  ))}
                </div>
              </div>
              <div className="mt-10 border-t border-bone/12 pt-6">
                <p className="eyebrow">Follow</p>
                <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
                  {SITE.socials.map((s) => (
                    <a
                      key={s.label}
                      href={s.href}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="text-bone/70 transition-colors hover:text-bronze"
                    >
                      {s.label}
                    </a>
                  ))}
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </Section>
    </>
  );
}
