// The public address of the site, for absolute URLs in metadata, the sitemap
// and robots.txt. NEXT_PUBLIC_SITE_URL wins; on Vercel the production domain
// is known; locally it is the dev server.
export const siteUrl = (() => {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/+$/, "");
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
})();

export const siteName = "AfterBuy";
export const siteTitle = "AfterBuy: receipts, savings and warranties in one photo";
export const siteDescription =
  "Photograph your receipt. See what it should have cost and be ready for any warranty, return or insurance claim, with Hungarian prices and law built in.";

// Brand colours (globals.css --ground and --tint-fill).
export const themeLight = "#f5f5f7";
export const themeDark = "#000000";
export const brand = "#0b7a52";
