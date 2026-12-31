import { CircleCheck, Compass, MessageCircleQuestionMark, ScanText } from "lucide-react";
import { Tile } from "@/components/ui/tile";
import { StartButton } from "@/components/welcome/start-button";
import { Logo } from "@/components/shell/logo";

/* What Iris does, in order. The second step is the one that makes it different. */
const STEPS = [
  { title: "Reads every document", text: "Each value links to the line it came from." },
  { title: "Tests what's missing", text: "Could any answer change the decision? If not, nobody waits." },
  { title: "Asks only what matters", text: "One short request to the broker, approved by an assistant." },
  { title: "People decide", text: "No agent can quote, decline or refer." },
];

const PATHS = [
  { icon: CircleCheck, hue: "lime", title: "Make a decision", text: "Kessler is ready for an underwriter. A build year is missing, but no answer would change the result.", role: "underwriter", to: "/cases/kessler-machine-shop", go: "Decide as the underwriter" },
  { icon: MessageCircleQuestionMark, hue: "orange", title: "Ask the broker", text: "Tolland needs an assistant. A missing roof year decides the outcome. Send the question, then answer it as the broker.", role: "assistant", to: "/cases/tolland-furniture?tab=emails", go: "Start as the assistant" },
  { icon: ScanText, hue: "violet", title: "Watch the agents", text: "Run a sample live, or send your own files, and follow each step.", role: "underwriter", to: "/inbox", go: "Open the inbox" },
  { icon: Compass, hue: "indigo", title: "Just explore", text: "Look around nine sample files and the dashboard. Switch roles at any time.", role: "underwriter", to: "/work", go: "Look around" },
] as const;

export default function Welcome() {
  return (
    <div className="relative isolate min-h-dvh px-5 py-7 md:px-12">
      <div className="glow absolute inset-x-0 top-0 -z-10 h-[75vh]" aria-hidden="true" />
      <main className="stagger mx-auto max-w-[1160px]">
        <Logo />
        <h1 className="mt-[7vh] max-w-[14em] text-[40px] leading-[1.05] font-semibold tracking-[-0.035em] text-balance md:text-[56px]">Every submission, ready for a decision</h1>
        <p className="mt-6 max-w-[40em] text-[17px] leading-relaxed md:text-lg">Today, any missing detail can stop a file. Iris first checks whether the answer could change the decision, and stops only if it could.</p>
        <h2 className="sr-only">How Iris works</h2>
        <ol className="mt-10 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-tint text-[13px] font-medium text-brand tabular-nums" aria-hidden="true">{i + 1}</span>
              <div><h3 className="font-semibold tracking-[-0.01em]">{s.title}</h3><p className="mt-0.5 text-[15px] leading-6 text-soft">{s.text}</p></div>
            </li>
          ))}
        </ol>
        <ul className="stagger mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
