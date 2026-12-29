import type { Metadata } from "next";
import { Geist, JetBrains_Mono } from "next/font/google";
import { MotionConfig } from "motion/react";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Iris", template: "%s | Iris" },
  description: "Prepares each insurance submission for an underwriter's decision.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} ${jetbrains.variable} antialiased`}>
      <body><MotionConfig reducedMotion="user">{children}</MotionConfig></body>
    </html>
  );
}
