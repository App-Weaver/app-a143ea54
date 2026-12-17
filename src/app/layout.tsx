import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import { Fraunces, Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { ChristmasDecor } from "@/components/christmas-decor";
import { UpdateNotice } from "@/components/update-notice";
import "./globals.css";

const displayFont = Fraunces({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

const sansFont = Plus_Jakarta_Sans({
  variable: "--font-sans-body",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Hallmark or Hoax?",
  description:
    "The festive Jackbox-style party game where players invent fake Hallmark Christmas movie titles and try to spot the hoax.",
};

export const viewport: Viewport = {
  themeColor: "#9E1B32",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${displayFont.variable} ${sansFont.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="festive-bg relative flex min-h-full flex-col text-[#FDF8F0] selection:bg-[#E6B85C] selection:text-[#0D2218]">
        <ChristmasDecor />
        <div className="relative z-10 flex min-h-full flex-1 flex-col">
          {children}
        </div>
        <UpdateNotice />
        <Analytics />
      </body>
    </html>
  );
}
