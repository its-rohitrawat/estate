"use client";

import { useState } from "react";

export default function SubscribeForm() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "done">("idle");

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        // No backend is wired up: this is where the ESP call goes.
        setState("done");
      }}
      className="flex flex-col gap-3 sm:flex-row"
    >
      <label className="sr-only" htmlFor="newsletter-email">
        Email address
      </label>
      <input
        id="newsletter-email"
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@company.com"
        className="min-w-0 flex-1 border border-bone/20 bg-transparent px-4 py-3.5 text-sm text-bone placeholder:text-bone/30 focus:border-bronze focus:outline-none"
      />
      <button
        type="submit"
        className="shrink-0 bg-bronze px-6 py-3.5 text-[0.7rem] tracking-[0.2em] text-ink uppercase transition-colors hover:bg-bone"
      >
        {state === "done" ? "Subscribed" : "Subscribe"}
      </button>
      <p aria-live="polite" className="sr-only">
        {state === "done" ? "Subscribed" : ""}
      </p>
    </form>
  );
}
