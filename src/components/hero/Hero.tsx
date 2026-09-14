"use client";

import dynamic from "next/dynamic";
import Link from "next/link";

const HeroScene = dynamic(() => import("./HeroScene"), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 grid place-items-center" aria-hidden>
      <div className="h-[52vmin] w-[52vmin] rounded-full bg-[radial-gradient(circle_at_38%_30%,rgba(194,163,107,0.22),transparent_62%)] blur-2xl" />
    </div>
  ),
});

export default function Hero() {
  return (
    <section className="relative grain flex min-h-[100svh] flex-col overflow-hidden pt-[72px]">
      {/* ambient floor + vignette behind the bust */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-1/2 h-[78vmin] w-[78vmin] -translate-x-1/2 -translate-y-[52%] rounded-full bg-[radial-gradient(circle_at_40%_32%,rgba(194,163,107,0.16),transparent_60%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_10%,transparent_35%,rgba(11,11,12,0.85)_100%)]" />
      </div>

      {/* On narrow screens the bust takes the middle band and the copy sits
          above and below it; from lg up it fills the section and the copy
          flanks it. */}
      <div className="absolute inset-x-0 top-[20%] bottom-[31%] lg:inset-0">
        <HeroScene />
      </div>

      {/* copy sits around the bust, never on top of the face */}
      <div className="shell relative z-10 flex flex-1 flex-col justify-between gap-8 py-10 lg:grid lg:grid-cols-12 lg:content-center lg:items-center lg:gap-10 lg:py-0">
        <div className="lg:col-span-4">
          <p className="eyebrow">Aarize Group · Since 1979</p>
          <h1 className="display mt-6 text-[clamp(2.5rem,5vw,4.4rem)] text-bone">
            Conventions
            <br />
            are to be
            <br />
            <span className="text-bronze italic">broken.</span>
          </h1>
        </div>

        <div className="hidden lg:col-span-4 lg:block" />

        {/* the scrim keeps this readable where the bust's shoulders reach it */}
        <div className="relative lg:col-span-4 lg:justify-self-end lg:text-right">
          <div className="pointer-events-none absolute -inset-x-6 -top-16 bottom-0 bg-gradient-to-t from-ink via-ink/85 to-transparent lg:hidden" />
          <div className="relative">
            <p className="lede max-w-sm lg:ml-auto">
              Boundaries are to be crossed. Tradition is to be defied. We build
              exclusive spaces with a character of their own — residential,
              commercial, retail and township.
            </p>
            <div className="mt-8 flex flex-wrap gap-4 lg:justify-end">
              <Link
                href="/township/karnelya"
                className="group inline-flex items-center gap-3 bg-bronze px-6 py-3.5 text-[0.72rem] tracking-[0.2em] text-ink uppercase transition-colors duration-300 hover:bg-bone"
              >
                Now launched · Karnelya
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
            </div>
          </div>
        </div>
      </div>

      <div className="shell relative z-10 pb-8">
        <div className="rule mb-6" />
        <div className="flex items-center justify-between gap-4 text-[0.62rem] tracking-[0.22em] text-bone/40 uppercase">
          {/* there is no cursor to move on a touch device */}
          <span className="hidden items-center gap-2.5 md:flex">
            <span className="inline-block h-1 w-1 animate-pulse rounded-full bg-bronze" />
            Move your cursor — the gaze follows
          </span>
          <span className="md:hidden">Gurugram · Karnal</span>
          <span className="hidden lg:inline">
            Gurugram · Karnal · Dwarka Expressway
          </span>
          <span>Scroll</span>
        </div>
      </div>
    </section>
  );
}
