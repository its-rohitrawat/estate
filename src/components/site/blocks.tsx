import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import Reveal from "./Reveal";

export type Card = {
  tag?: string;
  date?: string;
  title: string;
  copy?: string;
  href?: string;
  image?: string;
};

export function CardGrid({ items, cols = 3 }: { items: Card[]; cols?: 2 | 3 }) {
  const grid = cols === 2 ? "md:grid-cols-2" : "md:grid-cols-2 lg:grid-cols-3";
  return (
    <div className={`grid gap-px border border-bone/10 bg-bone/10 ${grid}`}>
      {items.map((c, i) => {
        const inner = (
          <>
            {c.image && (
              <div className="relative mb-6 aspect-[16/10] overflow-hidden bg-ink-3">
                <Image
                  src={c.image}
                  alt=""
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  className="object-cover transition-transform duration-[1.4s] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.05]"
                />
              </div>
            )}
            {(c.tag || c.date) && (
              <div className="flex items-center gap-3 text-[0.6rem] tracking-[0.2em] uppercase">
                {c.tag && <span className="text-bronze">{c.tag}</span>}
                {c.date && <span className="text-bone/30">{c.date}</span>}
              </div>
            )}
            <h3 className="display mt-4 text-2xl leading-tight text-bone transition-colors group-hover:text-bronze">
              {c.title}
            </h3>
            {c.copy && (
              <p className="mt-3 text-sm leading-relaxed text-bone/55">
                {c.copy}
              </p>
            )}
          </>
        );
        return (
          <Reveal key={c.title} delay={i * 70}>
            {c.href ? (
              <Link href={c.href} className="group block h-full bg-ink p-7">
                {inner}
              </Link>
            ) : (
              <div className="group h-full bg-ink p-7">{inner}</div>
            )}
          </Reveal>
        );
      })}
    </div>
  );
}

export function Prose({ children }: { children: ReactNode }) {
  return (
    <Reveal className="max-w-3xl space-y-6 text-sm leading-relaxed text-bone/60 [&_a]:text-bronze [&_a]:underline [&_a]:underline-offset-4 [&_h2]:display [&_h2]:mt-12 [&_h2]:mb-3 [&_h2]:text-2xl [&_h2]:text-bone [&_li]:mb-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_strong]:text-bone [&_ul]:list-disc [&_ul]:pl-5">
      {children}
    </Reveal>
  );
}

export function ImageStrip({
  items,
}: {
  items: { src: string; caption: string }[];
}) {
  return (
    <div className="grid gap-px bg-bone/10 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((g, i) => (
        <Reveal key={g.src} delay={i * 50}>
          <figure className="group relative aspect-[4/3] overflow-hidden bg-ink">
            <Image
              src={g.src}
              alt={g.caption}
              fill
              sizes="(max-width: 640px) 100vw, 33vw"
              className="object-cover transition-transform duration-[1.4s] ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.05]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-ink/90 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
            <figcaption className="absolute inset-x-0 bottom-0 translate-y-2 p-5 text-[0.65rem] tracking-[0.18em] text-bone/80 uppercase opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100">
              {g.caption}
            </figcaption>
          </figure>
        </Reveal>
      ))}
    </div>
  );
}
