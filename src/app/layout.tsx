import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import HtmlLang from "@/components/HtmlLang";
import SessionProvider from "@/components/SessionProvider";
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
        <Sidebar />
        <SessionProvider />
        <main className="mx-auto w-full max-w-5xl min-w-0 px-5 pt-8 pb-24 md:px-6 md:pt-14">
          {children}
        </main>
      </body>
    </html>
  );
}
