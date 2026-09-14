import Link from "next/link";
import { FOOTER_LINKS, NAV, SITE } from "@/lib/site";

export default function Footer() {
  return (
    <footer className="relative mt-px border-t border-bone/10 bg-ink-2">
      <div className="shell grid gap-12 py-16 md:grid-cols-12 md:py-20">
        <div className="md:col-span-4">
          <div className="display text-[2rem] leading-none text-bone">
            Aarize
          </div>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-bone/50">
            {SITE.address}
          </p>
          <div className="mt-6 space-y-1.5 text-sm">
            <a
              href={SITE.phoneHref}
              className="block text-bone/80 transition-colors hover:text-bronze"
            >
              {SITE.phone}
            </a>
            {SITE.emails.map((e) => (
              <a
                key={e}
                href={`mailto:${e}`}
                className="block text-bone/80 transition-colors hover:text-bronze"
              >
                {e}
              </a>
            ))}
          </div>
        </div>

        <div className="md:col-span-3">
          <h3 className="eyebrow">Portfolio</h3>
          <ul className="mt-5 space-y-2.5 text-sm">
            {NAV.slice(0, 4).map((n) => (
              <li key={n.href}>
                <Link
                  href={n.href}
                  className="text-bone/60 transition-colors hover:text-bronze"
                >
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="md:col-span-2">
          <h3 className="eyebrow">Group</h3>
          <ul className="mt-5 space-y-2.5 text-sm">
            {FOOTER_LINKS.map((n) => (
              <li key={n.href}>
                <Link
                  href={n.href}
                  className="text-bone/60 transition-colors hover:text-bronze"
                >
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="md:col-span-3">
          <h3 className="eyebrow">Follow</h3>
          <ul className="mt-5 space-y-2.5 text-sm">
            {SITE.socials.map((s) => (
              <li key={s.label}>
                <a
                  href={s.href}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-bone/60 transition-colors hover:text-bronze"
                >
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
          <Link
            href="/contact"
            className="mt-8 inline-flex items-center gap-2 border border-bronze/40 px-5 py-3 text-[0.7rem] tracking-[0.2em] text-bronze uppercase transition-colors hover:bg-bronze hover:text-ink"
          >
            Enquire
          </Link>
        </div>
      </div>

      <div className="shell border-t border-bone/8 py-6">
        <div className="flex flex-col gap-3 text-[0.7rem] text-bone/35 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {SITE.legal}. All rights reserved.
          </p>
          <p className="max-w-xl sm:text-right">
            Renders are artistic impressions. Not a legal offering. See{" "}
            <Link href="/disclaimer" className="underline hover:text-bronze">
              Disclaimer
            </Link>{" "}
            and{" "}
            <Link
              href="/project-documents"
              className="underline hover:text-bronze"
            >
              Project Documents
            </Link>
            .
          </p>
        </div>
      </div>
    </footer>
  );
}
