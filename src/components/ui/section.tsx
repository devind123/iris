import { About } from "@/components/ui/tip";
import { cn } from "@/lib/utils";

/** A titled part of a page. Space sets it apart, not a line or a box. */
export function Section({ title, about, aside, className, id, children }: { id?: string; title: string; about?: string; aside?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section id={id} className={cn("min-w-0", className)}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div className="flex items-center gap-1.5"><h2 className="text-[17px] leading-6 font-semibold tracking-[-0.015em]">{title}</h2>{about ? <About about={title.toLowerCase()}>{about}</About> : null}</div>
        {aside ? <div className="text-sm text-soft">{aside}</div> : null}
      </div>
      {children}
    </section>
  );
}
