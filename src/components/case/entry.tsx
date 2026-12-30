import { Check, CircleDashed, Eye, UserRoundCheck, type LucideIcon } from "lucide-react";
import { Tag, type Tone } from "@/components/ui/tag";
import type { EntryField, SourceRef } from "@/lib/types";
import type { CaseFile } from "./case-view";
import { SourceLink } from "./source-link";

const STATUS: Record<EntryField["status"], { tone: Tone; icon: LucideIcon; text: string }> = {
  matched: { tone: "quote", icon: Check, text: "Matches document" },
  confirmed: { tone: "refer", icon: UserRoundCheck, text: "Confirmed by a person" },
  unverified: { tone: "plain", icon: Eye, text: "Unverified" },
  missing: { tone: "plain", icon: CircleDashed, text: "Missing" },
};

export function Entry({ file, selected, onSource }: { file: CaseFile; selected: SourceRef | null; onSource: (ref: SourceRef) => void }) {
  const ready = file.data.entry.filter((f) => f.status === "matched" || f.status === "confirmed").length;
  return (
    <section className="pb-14">
      <div className="mb-1 flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-medium tracking-[-0.02em]">Drafted for the policy system</h2>
        <Tag tone={ready === file.data.entry.length ? "quote" : "plain"}>{ready} of {file.data.entry.length} filled in</Tag>
      </div>
      <p className="mb-4 max-w-[64ch] text-sm text-soft">Nobody needs to retype this. It is saved to the policy system, a stand-in here, once an underwriter decides.</p>
      <dl className="overflow-hidden rounded-xl bg-white shadow-[0_0_0_1px_var(--line)]">
        {file.data.entry.map((f) => {
          const s = STATUS[f.status];
          return (
            <div key={f.label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] items-center gap-x-5 gap-y-1.5 border-b px-5 py-3 last:border-b-0 sm:grid-cols-[180px_minmax(0,1fr)_auto]">
              <dt className="text-sm text-soft">{f.label}</dt>
              <dd className={f.value ? "text-[15px] font-medium tabular-nums" : "text-[15px] text-soft"}>
                <SourceLink source={f.source} selected={selected} onSource={onSource}>{f.value ?? (f.status === "missing" ? "Not in the documents" : "Unclear in the documents")}</SourceLink>
              </dd>
              <dd className="col-start-2 sm:col-start-3"><Tag tone={s.tone} icon={s.icon}>{s.text}</Tag></dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
