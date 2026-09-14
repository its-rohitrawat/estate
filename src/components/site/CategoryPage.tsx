import Image from "next/image";
import Reveal from "./Reveal";
import {
  EnquireStrip,
  PageHero,
  ProjectCard,
  Section,
  SectionHead,
} from "./ui";
import { projectsByCategory, type Category } from "@/lib/site";

export default function CategoryPage({ c }: { c: Category }) {
  const projects = projectsByCategory(c.label);

  return (
    <>
      <PageHero
        eyebrow={c.eyebrow}
        title={c.title}
        lede={c.lede}
        image={c.hero}
      />

      <Section>
        <div className="shell grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            {c.body.map((para, i) => (
              <Reveal key={i} delay={i * 90}>
                <p
                  className={
                    i === 0
                      ? "display text-[clamp(1.4rem,2.4vw,2rem)] leading-snug text-bone"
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
              <dl className="space-y-8">
                {c.pillars.map((p) => (
                  <div key={p.k} className="border-t border-bone/12 pt-5">
                    <dt className="display text-xl text-bronze">{p.k}</dt>
                    <dd className="mt-2 text-sm leading-relaxed text-bone/55">
                      {p.v}
                    </dd>
                  </div>
                ))}
              </dl>
            </Reveal>
          </div>
        </div>
      </Section>

      {projects.length > 0 && (
        <Section className="border-t border-bone/10">
          <div className="shell">
            <SectionHead
              eyebrow="In this portfolio"
              title={projects.length === 1 ? "The project" : "The projects"}
            />
            <div className="mt-12 grid gap-10 md:grid-cols-2 lg:gap-14">
              {projects.map((p) => (
                <ProjectCard key={p.slug} p={p} />
              ))}
            </div>
          </div>
        </Section>
      )}

      <Reveal>
        <div className="relative h-[46vh] min-h-[18rem] overflow-hidden">
          <Image
            src={c.hero}
            alt=""
            fill
            sizes="100vw"
            className="object-cover opacity-70"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/30 to-ink/50" />
        </div>
      </Reveal>

      <Section className="border-t border-bone/10">
        <div className="shell grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <SectionHead eyebrow="FAQs" title="Asked often" />
          </div>
          <dl className="lg:col-span-7 lg:col-start-6">
            {c.faqs.map((f, i) => (
              <Reveal key={f.q} delay={i * 70}>
                <div className="border-t border-bone/12 py-7">
                  <dt className="display text-xl text-bone">{f.q}</dt>
                  <dd className="mt-3 text-sm leading-relaxed text-bone/55">
                    {f.a}
                  </dd>
                </div>
              </Reveal>
            ))}
          </dl>
        </div>
      </Section>

      <EnquireStrip />
    </>
  );
}
