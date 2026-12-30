import { CirclePause, Play, ShieldCheck } from "lucide-react";
import { IconTile } from "@/components/ui/icon-tile";
import { StartButton } from "@/components/welcome/start-button";
import { Logo } from "@/components/shell/logo";

const PATHS = [
  { icon: ShieldCheck, tone: "quote", title: "A gap that doesn't matter", text: "Kessler Machine Shop left out the build year of a small shed. See why the file goes straight to an underwriter anyway, then decide it.", role: "underwriter", to: "/cases/kessler-machine-shop", go: "Decide as the underwriter" },
  { icon: CirclePause, tone: "person", title: "A gap that does", text: "Tolland Furniture left out a roof year that decides the outcome. Approve the question, answer it as the broker, and watch the file move.", role: "assistant", to: "/cases/tolland-furniture?tab=emails", go: "Start as the assistant" },
  { icon: Play, tone: "refer", title: "Watch it work", text: "Send one of nine submissions again, or your own files, and follow the agents step by step as they read it.", role: "underwriter", to: "/inbox", go: "Open the inbox" },
] as const;

export default function Welcome() {
  return (
    <div className="min-h-dvh bg-[linear-gradient(168deg,#4d95d8_0%,#8fc1f2_20%,#cfe6fa_42%,#fafaf9_68%,#fff3ee_100%)] px-5 py-7 md:px-12">
      <main className="mx-auto max-w-[1160px]">
        <Logo />
        <h1 className="mt-[12vh] max-w-[14em] text-[40px] leading-[1.05] font-medium tracking-[-0.04em] text-balance md:text-[62px]">Every submission, ready for a decision</h1>
        <p className="mt-6 max-w-[40em] text-[17px] leading-relaxed md:text-lg">Iris reads what brokers send to Tarnfield, works out which missing details could change the decision, and only stops for those. People make every decision.</p>
        <ul className="mt-14 grid gap-4 md:grid-cols-3">
          {PATHS.map((p) => (
            <li key={p.title} className="flex flex-col rounded-2xl bg-white p-6 shadow-lift">
              <IconTile icon={p.icon} tone={p.tone} size="md" className="mb-5" />
              <h2 className="text-[21px] font-medium tracking-[-0.025em]">{p.title}</h2>
              <p className="mt-2 mb-7 text-soft">{p.text}</p>
              <div className="mt-auto"><StartButton role={p.role} to={p.to}>{p.go}</StartButton></div>
            </li>
          ))}
        </ul>
        <p className="mt-10 max-w-[70ch] pb-10 text-sm text-ink/75">A demo for a fictional insurer. Every business, person and document is invented. You can switch between the assistant, underwriters, CUO and compliance lead at any time, and nobody else sees what you do here.</p>
      </main>
    </div>
  );
}
