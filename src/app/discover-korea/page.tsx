import type { Metadata } from "next";
import { DiscoverExperience } from "@/components/discover/experience";

export const metadata: Metadata = {
  title: "Discover Korea | MoreSo Tech",
  description: "Meet Korean culture, try your first Korean words and collect a digital passport. Free to explore with MoreSo Tech. No account needed to begin.",
};

export default function DiscoverKoreaPage() {
  return <DiscoverExperience />;
}
