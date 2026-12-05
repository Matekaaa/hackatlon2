import type { MetadataRoute } from "next";
import { siteDescription, siteName, siteTitle, themeLight } from "@/lib/site";

// Makes AfterBuy installable ("Add to Home Screen"): it opens like an app at
// the till, and the service worker can show price-drop notifications.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: siteTitle,
    short_name: siteName,
    description: siteDescription,
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: themeLight,
    theme_color: themeLight,
    categories: ["finance", "shopping", "productivity"],
    lang: "en",
    icons: [
      { src: "/icons/192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Scan a receipt", short_name: "Scan", url: "/scan", icons: [{ src: "/icons/192.png", sizes: "192x192" }] },
      { name: "Warranties", url: "/warranties", icons: [{ src: "/icons/192.png", sizes: "192x192" }] },
    ],
  };
}
