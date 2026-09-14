import type { Metadata } from "next";
import ProjectDetail from "@/components/site/ProjectDetail";
import { projectBySlug } from "@/lib/site";

const p = projectBySlug("south-drive")!;

export const metadata: Metadata = {
  title: `${p.name} — ${p.location}`,
  description: p.intro,
  openGraph: { images: [p.hero] },
};

export default function Page() {
  return <ProjectDetail p={p} />;
}
