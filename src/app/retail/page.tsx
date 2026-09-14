import type { Metadata } from "next";
import CategoryPage from "@/components/site/CategoryPage";
import { categoryBySlug } from "@/lib/site";

const c = categoryBySlug("retail")!;

export const metadata: Metadata = { title: "Retail", description: c.lede };

export default function Page() {
  return <CategoryPage c={c} />;
}
