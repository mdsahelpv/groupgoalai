import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/providers";

const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter" });

export const metadata: Metadata = {
  title: "GroupGoalAI — Your AI Teammate",
  description: "An AI teammate that lives in your group chat to keep shared goals on track.",
  openGraph: {
    title: "GroupGoalAI",
    description: "Your AI teammate for unstoppable group goals.",
    siteName: "GroupGoalAI",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
