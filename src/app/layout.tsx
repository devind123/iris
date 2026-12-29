import type { Metadata } from "next";
import { Geist, JetBrains_Mono } from "next/font/google";
import { MotionConfig } from "motion/react";
import { Rail } from "@/components/shell/rail";
import { session } from "@/server/session";
import { needsRole } from "@/lib/work";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Iris", template: "%s | Iris" },
  description: "Prepares each insurance submission for an underwriter's decision.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { store, workspace, role } = await session();
  const cases = await store.listCases(workspace);
  return (
    <html lang="en" className={`${geist.variable} ${jetbrains.variable} antialiased`}>
      <body className="min-h-dvh md:grid md:grid-cols-[232px_minmax(0,1fr)]">
        <MotionConfig reducedMotion="user">
          <Rail role={role} waiting={cases.filter((c) => needsRole(c, role)).length} />
          <main className="min-w-0">{children}</main>
        </MotionConfig>
      </body>
    </html>
  );
}
