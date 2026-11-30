import Link from "next/link";

export default function NotFound() {
  return (
    <section className="grain flex min-h-svh items-center py-24">
      <div className="shell">
        <p className="eyebrow">404</p>
        <h1 className="display mt-5 max-w-3xl text-[clamp(2.4rem,6vw,5rem)] text-bone">
          This address does not exist.
        </h1>
        <p className="lede mt-6 max-w-xl">The page you asked for is not here.</p>
        <Link
          href="/"
          className="mt-10 inline-block text-[0.7rem] tracking-[0.2em] text-white uppercase underline decoration-white/40 underline-offset-4 hover:decoration-white"
        >
          Open the 3D virtual tour
        </Link>
      </div>
    </section>
  );
}
