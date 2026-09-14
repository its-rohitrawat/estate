import type { Metadata } from "next";
import CategoryPage from "@/components/site/CategoryPage";
import { categoryBySlug } from "@/lib/site";

const c = categoryBySlug("township")!;

export const metadata: Metadata = { title: "Township", description: c.lede };

export default function Page() {
  return <CategoryPage c={c} />;
}
