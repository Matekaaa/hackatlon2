import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import HtmlLang from "@/components/HtmlLang";
import Sidebar from "@/components/Sidebar";
import { themeInitScript } from "@/lib/theme";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin", "latin-ext"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Receipt Saver",
  description:
    "Photograph your receipt. See what it should have cost, and be ready for any warranty, return or insurance claim.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
        <HtmlLang />
        <div className="md:flex">
          <Sidebar />
          <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 md:px-8">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
