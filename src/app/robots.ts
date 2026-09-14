import type { MetadataRoute } from "next";

// Required for the static export; harmless on a server build.
export const dynamic = "force-static";


export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/"] }],
    sitemap: "https://www.aarize.in/sitemap.xml",
  };
}
