import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CrisisSense: AI Emergency Triage Command Center",
  description:
    "AI-assisted emergency triage decision-support command center prototype.",
};

/**
 * Root Next.js App Router layout rendering global fonts, persistent safety disclaimer banner,
 * and application children.
 *
 * @param props - Standard Next.js `LayoutProps<"/">` containing `children`.
 * @returns HTML document shell with prototype disclaimer banner.
 */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <div
          role="alert"
          aria-label="Emergency service disclaimer"
          className="sticky top-0 z-50 w-full border-b-2 border-neutral-950 bg-amber-400 px-4 py-2.5 text-center text-xs font-bold tracking-wide text-neutral-950 shadow-sm sm:text-sm"
        >
          Decision-support prototype only — not a real emergency service. Do not
          rely on this tool for live emergency dispatch.
        </div>
        {children}
      </body>
    </html>
  );
}
