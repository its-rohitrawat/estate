import type { NextConfig } from "next";

/**
 * `STATIC_EXPORT=1 next build` writes a self-contained static site to `out/`
 * that any file host can serve (S3, Netlify, Nginx, cPanel). The tour is a
 * client-side WebGL page that fetches /data/district.json, so nothing needs a
 * server — the image optimiser is switched off because it would.
 */
const staticExport = process.env.STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  // The repo root sits here; without this Next walks up to ~/Downloads and
  // complains about a lockfile outside the project.
  turbopack: { root: __dirname },
  ...(staticExport && {
    output: "export",
    // routes become `<route>/index.html`, so plain file hosts resolve them
    trailingSlash: true,
    images: { unoptimized: true },
  }),
};

export default nextConfig;
