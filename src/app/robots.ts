import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

// Only the sign-in and privacy pages are public; everything else is a
// signed-in user's own data and sends visitors to /login.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: ["/login", "/privacy"], disallow: ["/"] },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
