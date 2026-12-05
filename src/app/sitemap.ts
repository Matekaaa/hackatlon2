import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

// The public pages only (the rest needs an account).
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${siteUrl}/login`, changeFrequency: "monthly", priority: 1 },
    { url: `${siteUrl}/privacy`, changeFrequency: "yearly", priority: 0.3 },
  ];
}
