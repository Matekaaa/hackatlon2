import type { Metadata, Viewport } from "next";
import { Geist_Mono } from "next/font/google";
import BackButton from "@/components/BackButton";
import HtmlLang from "@/components/HtmlLang";
import SessionProvider from "@/components/SessionProvider";
import Sidebar from "@/components/Sidebar";
import T from "@/components/T";
import { siteDescription, siteName, siteTitle, siteUrl, themeDark, themeLight } from "@/lib/site";
import { langInitScript, themeInitScript } from "@/lib/theme";
import "./globals.css";

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: siteTitle, template: `%s · ${siteName}` },
  description: siteDescription,
  applicationName: siteName,
  appleWebApp: { capable: true, title: siteName, statusBarStyle: "default" },
  openGraph: {
    type: "website",
    siteName,
    title: siteTitle,
    description: siteDescription,
    url: "/",
    locale: "en_GB",
    alternateLocale: ["hu_HU"],
  },
  twitter: { card: "summary_large_image", title: siteTitle, description: siteDescription },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: themeLight },
    { media: "(prefers-color-scheme: dark)", color: themeDark },
  ],
  colorScheme: "light dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript + langInitScript }} />
      </head>
      <body className="min-h-full bg-ground text-label">
        <a
          href="#main"
          className="sr-only z-50 rounded-full bg-tint px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2 dark:text-black"
        >
          <T k="nav.skip" />
        </a>
        <HtmlLang />
        <Sidebar />
        <SessionProvider />
        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-5xl min-w-0 px-5 pt-8 pb-[calc(6rem+var(--tabbar))] outline-none md:px-6 md:pt-14"
        >
          <BackButton />
          {children}
        </main>
      </body>
    </html>
  );
}
