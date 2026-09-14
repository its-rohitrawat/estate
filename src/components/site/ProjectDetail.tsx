import Image from "next/image";
import Link from "next/link";
import Reveal from "./Reveal";
import { EnquireStrip, PageHero, Section, SectionHead, Stat } from "./ui";
import type { Project } from "@/lib/site";

export default function ProjectDetail({ p }: { p: Project }) {
  return (
    <>
      <PageHero
        eyebrow={`${p.category} · ${p.location}`}
        title={p.name}
        lede={p.intro}
        image={p.hero}
      />

      <Section>
        <div className="shell">
          <Reveal>
            <dl className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
              {p.highlights.map((h) => (
                <Stat key={h.k} k={h.k} v={h.v} />
              ))}
            </dl>
          </Reveal>

          <div className="mt-20 grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <Reveal>
                <p className="eyebrow">{p.tagline}</p>
              </Reveal>
              {p.body.map((para, i) => (
                <Reveal key={i} delay={i * 90}>
                  <p
                    className={
                      i === 0
                        ? "display mt-5 text-[clamp(1.4rem,2.4vw,2rem)] leading-snug text-bone"
                        : "lede mt-7"
                    }
                  >
                    {para}
                  </p>
                </Reveal>
              ))}
            </div>

            <div className="lg:col-span-4 lg:col-start-9">
              <Reveal delay={140}>
                <div className="border border-bone/12 p-7">
                  <p className="eyebrow">Status</p>
                  <p className="display mt-3 text-2xl text-bone">{p.status}</p>
                  <div className="rule my-6" />
                  <p className="eyebrow">Scale</p>
                  <p className="mt-2 text-sm text-bone/65">{p.scale}</p>
                  {p.rera && (
                    <>
                      <div className="rule my-6" />
                      <p className="eyebrow">RERA</p>
                      <p className="mt-2 font-mono text-xs break-all text-bone/70">
                        {p.rera}
                      </p>
                      {p.reraNote && (
                        <p className="mt-2 text-xs text-bone/40">
                          {p.reraNote}
                        </p>
                      )}
                    </>
                  )}
                  <Link
                    href="/project-documents"
                    className="mt-7 inline-block text-[0.68rem] tracking-[0.2em] text-bronze uppercase underline-offset-4 hover:underline"
                  >
                    Project documents
                  </Link>
                </div>
              </Reveal>
            </div>
          </div>
        </div>
      </Section>

      <Section className="border-t border-bone/10">
        <div className="shell">
          <SectionHead
            eyebrow="What is here"
            title="Amenity and specification"
          />
          <ul className="mt-12 grid gap-x-10 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
            {p.amenities.map((a, i) => (
              <Reveal key={a} delay={i * 40}>
                <li className="flex items-baseline gap-3 border-b border-bone/8 pb-4 text-sm text-bone/65">
                  <span className="font-mono text-[0.6rem] text-bronze">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {a}
                </li>
              </Reveal>
            ))}
          </ul>
        </div>
      </Section>

      <Section className="border-t border-bone/10">
        <div className="shell">
          <SectionHead eyebrow="Gallery" title="Artistic impressions" />
        </div>
        <div className="mt-12 grid gap-px bg-bone/10 sm:grid-cols-2">
          {p.gallery.map((g, i) => (
            <Reveal key={g} delay={i * 60}>
              <div className="relative aspect-[16/10] overflow-hidden bg-ink">
                <Image
                  src={g}
                  alt={`${p.name} — artistic impression ${i + 1}`}
                  fill
                  sizes="(max-width: 640px) 100vw, 50vw"
                  className="object-cover transition-transform duration-[1.4s] ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.04]"
                />
              </div>
            </Reveal>
          ))}
        </div>
        <div className="shell mt-6">
          <p className="text-xs text-bone/35">
            Images are artistic impressions and not a representation of the
            completed development.
          </p>
        </div>
      </Section>

      <EnquireStrip />
    </>
  );
}
