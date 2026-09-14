"use client";

import { useState } from "react";
import { PROJECTS } from "@/lib/site";

const FIELD =
  "w-full border border-bone/20 bg-transparent px-4 py-3.5 text-sm text-bone placeholder:text-bone/30 focus:border-bronze focus:outline-none";

export default function EnquiryForm() {
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <div className="border border-bronze/40 p-8" aria-live="polite">
        <p className="eyebrow">Received</p>
        <p className="display mt-3 text-2xl text-bone">
          Thank you — we will call.
        </p>
        <p className="mt-3 text-sm text-bone/55">
          Our team responds within one working day. For anything urgent, call
          +91 9464 700 700.
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        // No backend is wired up: post to your CRM endpoint here.
        setSent(true);
      }}
      className="grid gap-4 sm:grid-cols-2"
    >
      <div className="sm:col-span-1">
        <label htmlFor="name" className="eyebrow">
          Name
        </label>
        <input id="name" name="name" required className={`${FIELD} mt-2`} />
      </div>
      <div className="sm:col-span-1">
        <label htmlFor="phone" className="eyebrow">
          Phone
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          required
          inputMode="tel"
          className={`${FIELD} mt-2`}
        />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="email" className="eyebrow">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          className={`${FIELD} mt-2`}
        />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="project" className="eyebrow">
          Interested in
        </label>
        <select
          id="project"
          name="project"
          className={`${FIELD} mt-2`}
          defaultValue=""
        >
          <option value="" disabled>
            Select a project
          </option>
          {PROJECTS.map((p) => (
            <option key={p.slug} value={p.slug} className="bg-ink">
              {p.name} — {p.category}
            </option>
          ))}
          <option value="other" className="bg-ink">
            Something else
          </option>
        </select>
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="message" className="eyebrow">
          Message
        </label>
        <textarea
          id="message"
          name="message"
          rows={4}
          className={`${FIELD} mt-2`}
        />
      </div>
      <button
        type="submit"
        className="sm:col-span-2 bg-bronze px-6 py-4 text-[0.7rem] tracking-[0.2em] text-ink uppercase transition-colors hover:bg-bone"
      >
        Send enquiry
      </button>
      <p className="sm:col-span-2 text-xs text-bone/35">
        By submitting you agree to be contacted about Aarize Group projects.
      </p>
    </form>
  );
}
