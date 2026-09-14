import Link from "next/link";
import { NAV } from "@/lib/site";

export default function NotFound() {
  return (
    <section className="grain flex min-h-[80svh] items-center pt-32 pb-24">
      <div className="shell">
        <p className="eyebrow">404</p>
        <h1 className="display mt-5 max-w-3xl text-[clamp(2.4rem,6vw,5rem)] text-bone">
          This address does not exist yet.
        </h1>
        <p className="lede mt-6 max-w-xl">
          The page you asked for is not here. The portfolio is below.
        </p>
        <ul className="mt-12 flex flex-wrap gap-x-8 gap-y-3">
          {NAV.map((n) => (
            <li key={n.href}>
              <Link
                href={n.href}
                className="text-sm text-bone/60 underline-offset-4 transition-colors hover:text-bronze hover:underline"
              >
                {n.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
