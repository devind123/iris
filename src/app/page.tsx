import { CircleCheck, CirclePause, ScanText } from "lucide-react";
import { Tile } from "@/components/ui/tile";
import { StartButton } from "@/components/welcome/start-button";
import { Logo } from "@/components/shell/logo";

const PATHS = [
  { icon: CircleCheck, hue: "lime", title: "A gap that doesn't matter", text: "Kessler left out a small shed's build year. See why nobody waits for it, then decide.", role: "underwriter", to: "/cases/kessler-machine-shop", go: "Decide as the underwriter" },
  { icon: CirclePause, hue: "orange", title: "A gap that does", text: "Tolland left out a roof year that decides the outcome. Ask the broker, answer as them, and watch it move.", role: "assistant", to: "/cases/tolland-furniture?tab=emails", go: "Start as the assistant" },
  { icon: ScanText, hue: "violet", title: "Watch it work", text: "Run a sample live, or send your own files, and follow each step.", role: "underwriter", to: "/inbox", go: "Open the inbox" },
] as const;

export default function Welcome() {
  return (
    <div className="relative isolate min-h-dvh px-5 py-7 md:px-12">
      <div className="glow absolute inset-x-0 top-0 -z-10 h-[75vh]" aria-hidden="true" />
      <main className="stagger mx-auto max-w-[1160px]">
        <Logo />
        <h1 className="mt-[12vh] max-w-[14em] text-[40px] leading-[1.05] font-semibold tracking-[-0.035em] text-balance md:text-[56px]">Every submission, ready for a decision</h1>
        <p className="mt-6 max-w-[40em] text-[17px] leading-relaxed md:text-lg">Iris reads what brokers send and stops only for missing details that could change the decision. People make every decision.</p>
        <ul className="stagger mt-14 grid gap-4 md:grid-cols-3">
          {PATHS.map((p) => (
            <li key={p.title} className="group flex flex-col rounded-2xl bg-white p-6 shadow-lift transition-shadow duration-200 hover:shadow-[0_0_0_1px_#d6d3cc,0_14px_34px_#22211f17]">
              <Tile icon={p.icon} hue={p.hue} />
              <h2 className="mt-4 text-[19px] font-semibold tracking-[-0.02em]">{p.title}</h2>
              <p className="mt-2 mb-7 text-soft">{p.text}</p>
              <div className="mt-auto"><StartButton role={p.role} to={p.to}>{p.go}</StartButton></div>
            </li>
          ))}
        </ul>
        <p className="mt-10 max-w-[70ch] pb-10 text-sm text-soft">A demo for a fictional insurer. Everything in it is invented, and nobody else sees what you do here.</p>
      </main>
    </div>
  );
}
