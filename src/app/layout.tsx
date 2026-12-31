import type { Metadata } from "next";
import { DM_Sans, JetBrains_Mono } from "next/font/google";
import { MotionConfig } from "motion/react";
import { Visits } from "@/components/visits";
import "./globals.css";

const dmSans = DM_Sans({ variable: "--font-dm-sans", subsets: ["latin"] });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Iris", template: "%s | Iris" },
  description: "Prepares each insurance submission for an underwriter's decision.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${dmSans.variable} ${jetbrains.variable} antialiased`}>
      <body><MotionConfig reducedMotion="user">{children}</MotionConfig><Visits /></body>
    </html>
  );
}
