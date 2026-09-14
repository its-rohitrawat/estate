import type { MetadataRoute } from "next";

import { CATEGORIES, PROJECTS } from "@/lib/site";

// Required for the static export; harmless on a server build.
export const dynamic = "force-static";

const BASE = "https://www.aarize.in";

const STATIC = [
  "/",
  "/media",
  "/advertisement",
  "/newsletter",
  "/careers",
  "/blog",
  "/contact",
  "/life-at-aarize",
  "/events",
  "/events/channel-partner-meets",
  "/awards",
  "/people",
  "/celebration",
  "/disclaimer",
  "/project-documents",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    ...STATIC.map((path) => ({
      url: `${BASE}${path}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: path === "/" ? 1 : 0.6,
    })),
    ...CATEGORIES.map((c) => ({
      url: `${BASE}/${c.slug}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...PROJECTS.map((p) => ({
      url: `${BASE}${p.href}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
  ];
}
