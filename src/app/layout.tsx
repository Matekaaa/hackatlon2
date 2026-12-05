import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import HtmlLang from "@/components/HtmlLang";
import Sidebar from "@/components/Sidebar";
import { themeInitScript } from "@/lib/theme";
import "./globals.css";

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AfterBuy",
  description:
    "Photograph your receipt. See what it should have cost, and be ready for any warranty, return or insurance claim.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full bg-ground text-label">
        <HtmlLang />
        <div className="md:flex">
          <Sidebar />
          <main className="mx-auto w-full max-w-4xl min-w-0 flex-1 px-4 pt-6 pb-16 md:px-8 md:pt-10">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
