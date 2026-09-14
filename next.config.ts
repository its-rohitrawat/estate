import type { NextConfig } from "next";

/**
 * `STATIC_EXPORT=1 next build` writes a self-contained static site to `out/`
 * that any file host can serve (S3, Netlify, Nginx, cPanel). Every route here is
 * already prerendered, so nothing is lost — except the image optimiser, which
 * needs a server; the renders are pre-sized WebP, so they ship as they are.
 */
const staticExport = process.env.STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  // The repo root sits here; without this Next walks up to ~/Downloads and
  // complains about a lockfile outside the project.
  turbopack: { root: __dirname },
  ...(staticExport && {
    output: "export",
    // `/residential` -> `/residential/index.html`, so plain file hosts resolve it
    trailingSlash: true,
    images: { unoptimized: true },
  }),
};

export default nextConfig;
