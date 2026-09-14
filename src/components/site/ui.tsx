import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";
import Reveal from "./Reveal";
import type { Project } from "@/lib/site";

export function Section({
  children,
  className = "",
  id,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={`relative py-20 md:py-28 ${className}`}>
      {children}
    </section>
  );
}

export function SectionHead({
  eyebrow,
  title,
  lede,
  align = "left",
}: {
  eyebrow?: string;
  title: ReactNode;
  lede?: ReactNode;
  align?: "left" | "center";
}) {
  return (
    <Reveal
      className={
        align === "center" ? "mx-auto max-w-3xl text-center" : "max-w-3xl"
      }
    >
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h2 className="display mt-4 text-[clamp(2rem,4.2vw,3.6rem)] text-bone">
        {title}
      </h2>
      {lede && <p className="lede mt-6">{lede}</p>}
    </Reveal>
  );
}

export function ArrowLink({
  href,
  children,
  variant = "ghost",
}: {
  href: string;
  children: ReactNode;
  variant?: "ghost" | "solid";
}) {
  const base =
    "group inline-flex items-center gap-3 px-6 py-3.5 text-[0.72rem] tracking-[0.2em] uppercase transition-colors duration-300";
  const skin =
    variant === "solid"
      ? "bg-bronze text-ink hover:bg-bone"
      : "border border-bone/25 text-bone hover:border-bronze hover:text-bronze";
  return (
    <Link href={href} className={`${base} ${skin}`}>
      {children}
      <svg
        width="16"
        height="8"
        viewBox="0 0 16 8"
        fill="none"
        aria-hidden
        className="transition-transform duration-300 group-hover:translate-x-1"
      >
        <path
          d="M0 4h14M10.5 0.5L14.5 4l-4 3.5"
          stroke="currentColor"
          strokeWidth="1"
        />
      </svg>
    </Link>
  );
}

export function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div className="border-t border-bone/12 pt-4">
      <dt className="text-[0.65rem] tracking-[0.2em] text-bone/40 uppercase">
        {k}
      </dt>
      <dd className="display mt-2 text-xl text-bone">{v}</dd>
    </div>
  );
}

export function ProjectCard({
  p,
  priority,
}: {
  p: Project;
  priority?: boolean;
}) {
  return (
    <Reveal>
      <Link href={p.href} className="group block">
        <div className="relative aspect-[4/3] overflow-hidden bg-ink-3">
          <Image
            src={p.hero}
            alt={`${p.name} — ${p.location}`}
            fill
            priority={priority}
            sizes="(max-width: 768px) 100vw, 50vw"
            className="object-cover transition-transform duration-[1.4s] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.06]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/45 to-ink/5" />
          <div className="absolute inset-x-0 bottom-0 p-6">
            <p className="text-[0.62rem] tracking-[0.24em] text-bronze uppercase">
              {p.category} · {p.status}
            </p>
            <h3 className="display mt-2 text-3xl text-bone">{p.name}</h3>
            <p className="mt-1 text-sm text-bone/55">{p.location}</p>
          </div>
        </div>
        <p className="mt-4 max-w-md text-sm leading-relaxed text-bone/50">
          {p.tagline}
        </p>
      </Link>
    </Reveal>
  );
}

export function PageHero({
  eyebrow,
  title,
  lede,
  image,
  small,
}: {
  eyebrow: string;
  title: ReactNode;
  lede?: ReactNode;
  image?: string;
  small?: boolean;
}) {
  return (
    <section
      className={`relative grain flex items-end overflow-hidden ${
        small ? "min-h-[52vh] pt-32 pb-16" : "min-h-[72vh] pt-40 pb-20"
      }`}
    >
      {image && (
        <>
          <Image
            src={image}
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/70 to-ink/40" />
        </>
      )}
      <div className="shell relative">
        <Reveal>
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="display mt-5 max-w-4xl text-[clamp(2.4rem,6.4vw,5.2rem)] text-bone">
            {title}
          </h1>
          {lede && <p className="lede mt-7 max-w-2xl">{lede}</p>}
        </Reveal>
      </div>
    </section>
  );
}

export function EnquireStrip() {
  return (
    <Section className="border-t border-bone/10">
      <div className="shell grid items-end gap-10 md:grid-cols-2">
        <SectionHead
          eyebrow="Let's start the conversation"
          title={<>Come see what we mean.</>}
          lede="Site visits, floor plates, payment structures and channel-partner terms — our team answers in person, not in a brochure."
        />
        <Reveal delay={120} className="flex flex-wrap gap-4 md:justify-end">
          <ArrowLink href="/contact" variant="solid">
            Enquire now
          </ArrowLink>
          <ArrowLink href="/project-documents">Project documents</ArrowLink>
        </Reveal>
      </div>
    </Section>
  );
}
