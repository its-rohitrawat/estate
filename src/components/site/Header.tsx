"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useScrolledPast } from "@/lib/hooks";
import { NAV, SITE } from "@/lib/site";

export default function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const solid = useScrolledPast(24);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const active = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-[background-color,backdrop-filter,border-color] duration-500 ${
        solid || open
          ? "border-b border-bone/10 bg-ink/85 backdrop-blur-xl"
          : "border-b border-transparent"
      }`}
    >
      <div className="shell flex h-[72px] items-center justify-between gap-6">
        <Link
          href="/"
          className="group flex items-baseline gap-2.5"
          aria-label={SITE.name}
        >
          <span className="display text-[1.6rem] leading-none tracking-tight text-bone">
            Aarize
          </span>
          <span className="hidden h-3 w-px bg-bronze/60 sm:block" />
          <span className="hidden text-[0.6rem] tracking-[0.3em] text-bone/45 uppercase sm:block">
            Group
          </span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          {NAV.map((item) => (
            <div key={item.href} className="group relative">
              <Link
                href={item.href}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-[0.78rem] tracking-wide transition-colors ${
                  active(item.href)
                    ? "text-bronze"
                    : "text-bone/70 hover:text-bone"
                }`}
              >
                {item.label}
                {item.children && (
                  <svg
                    width="8"
                    height="5"
                    viewBox="0 0 8 5"
                    fill="none"
                    aria-hidden
                  >
                    <path
                      d="M1 1l3 3 3-3"
                      stroke="currentColor"
                      strokeWidth="1.1"
                    />
                  </svg>
                )}
              </Link>
              {item.children && (
                <div className="invisible absolute left-0 top-full w-56 translate-y-1 border border-bone/10 bg-ink-2/95 p-1.5 opacity-0 shadow-2xl shadow-black/60 backdrop-blur-xl transition-all duration-300 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100">
                  {item.children.map((c) => (
                    <Link
                      key={c.href}
                      href={c.href}
                      className="block px-3 py-2 text-[0.8rem] text-bone/70 transition-colors hover:bg-bone/5 hover:text-bronze"
                    >
                      {c.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>

        <div className="flex items-center gap-4">
          <a
            href={SITE.phoneHref}
            className="hidden text-[0.78rem] tracking-wide text-bone/70 transition-colors hover:text-bronze xl:block"
          >
            {SITE.phone}
          </a>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="flex h-9 w-9 flex-col items-center justify-center gap-[5px] lg:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
          >
            <span
              className={`h-px w-5 bg-bone transition-transform duration-300 ${open ? "translate-y-[3px] rotate-45" : ""}`}
            />
            <span
              className={`h-px w-5 bg-bone transition-transform duration-300 ${open ? "-translate-y-[3px] -rotate-45" : ""}`}
            />
          </button>
        </div>
      </div>

      {/* mobile drawer */}
      <div
        className={`overflow-y-auto border-t border-bone/10 bg-ink/97 backdrop-blur-xl transition-[max-height] duration-500 lg:hidden ${
          open ? "max-h-[calc(100dvh-72px)]" : "max-h-0"
        }`}
      >
        <div className="shell py-6">
          {NAV.map((item) => (
            <div key={item.href} className="border-b border-bone/8 py-1">
              <Link
                href={item.href}
                onClick={() => setOpen(false)}
                className={`block py-2.5 text-lg ${active(item.href) ? "text-bronze" : "text-bone/85"}`}
              >
                {item.label}
              </Link>
              {item.children && (
                <div className="pb-2 pl-4">
                  {item.children.map((c) => (
                    <Link
                      key={c.href}
                      href={c.href}
                      onClick={() => setOpen(false)}
                      className="block py-1.5 text-sm text-bone/50"
                    >
                      {c.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ))}
          <a
            href={SITE.phoneHref}
            onClick={() => setOpen(false)}
            className="mt-6 block text-sm tracking-widest text-bronze uppercase"
          >
            {SITE.phone}
          </a>
        </div>
      </div>
    </header>
  );
}
