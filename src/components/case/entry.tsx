import type { SourceRef } from "@/lib/types";
import type { CaseFile } from "./case-view";
import { SourceLink } from "./source-link";

export function Entry({ file, selected, onSource }: { file: CaseFile; selected: SourceRef; onSource: (ref: SourceRef) => void }) {
  return (
    <section className="pb-16">
      <h2 className="text-lg tracking-[-0.02em]">Drafted for the policy system</h2>
      <p className="mt-1 mb-4 max-w-[60ch] text-sm text-soft">Nobody needs to retype this. The policy system here is a stand-in, and the entry is meant to be saved once an underwriter decides.</p>
      <dl className="border-t">
        {file.data.entry.map((f) => (
          <div key={f.label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-4 border-b py-3">
            <dt className="text-soft">{f.label}</dt>
            <dd>
              {f.source ? <SourceLink source={f.source} selected={selected} onSource={onSource}>{f.value ?? "Not in the documents"}</SourceLink> : f.value}
              {f.status === "unverified" ? <span className="ml-2 text-sm text-soft">Unverified</span> : null}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
