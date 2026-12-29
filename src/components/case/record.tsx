import type { RecordItem } from "./case-view";

export function Record({ events }: { events: RecordItem[] }) {
  return (
    <section className="pb-16">
      <h2 className="text-lg tracking-[-0.02em]">Everything that happened to this file</h2>
      <p className="mt-1 mb-4 max-w-[60ch] text-sm text-soft">Entries can be added but never changed or removed. The database refuses it.</p>
      <ol className="border-t">
        {events.map((e) => (
          <li key={e.id} className="grid gap-x-6 gap-y-0.5 border-b py-3 sm:grid-cols-[170px_minmax(0,1fr)]">
            <time className="figure pt-0.5 text-soft">{e.at}</time>
            <div><p>{e.title}</p>{e.detail ? <p>{e.detail}</p> : null}<p className="text-sm text-soft">{e.actor}</p></div>
          </li>
        ))}
      </ol>
    </section>
  );
}
