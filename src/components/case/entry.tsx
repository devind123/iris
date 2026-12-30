import type { SourceRef } from "@/lib/types";
import type { CaseFile } from "./case-view";
import { SourceLink } from "./source-link";

export function Entry({ file, selected, onSource }: { file: CaseFile; selected: SourceRef | null; onSource: (ref: SourceRef) => void }) {
  return (
    <section className="pb-16">
      <h2 className="text-[17px] font-semibold tracking-[-0.015em]">Drafted for the policy system</h2>
      <p className="mt-1 mb-4 max-w-[60ch] text-sm text-soft">Nobody needs to retype this. It is saved to the policy system, a stand-in here, once an underwriter decides.</p>
      <dl className="border-t">
        {file.data.entry.map((f) => (
          <div key={f.label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-4 border-b py-3">
            <dt className="text-soft">{f.label}</dt>
            <dd>
              <SourceLink source={f.source} selected={selected} onSource={onSource}>{f.value ?? (f.status === "missing" ? "Not in the documents" : "Unclear in the documents")}</SourceLink>
              {f.status === "unverified" && f.value ? <span className="ml-2 text-sm text-soft">Unverified</span> : f.status === "confirmed" ? <span className="ml-2 text-sm text-soft">Confirmed by a person</span> : null}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
