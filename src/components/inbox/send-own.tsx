"use client";

import { ShieldAlert, Upload, X } from "lucide-react";
import Link from "next/link";
import { startTransition, useActionState, useRef, useState } from "react";
import { sendOwn } from "@/app/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { FileTile, fileKind } from "@/components/ui/file-tile";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const size = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

export function SendOwn() {
  const [state, action, pending] = useActionState(sendOwn, null);
  const [files, setFiles] = useState<File[]>([]);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  /** The list on screen and the form's own file field always hold the same files. */
  const put = (list: File[]) => {
    const held = new DataTransfer();
    for (const f of list) held.items.add(f);
    if (input.current) input.current.files = held.files;
    setFiles(list);
  };
  const add = (more: FileList) => { const list = [...more]; put([...files.filter((f) => !list.some((n) => n.name === f.name)), ...list]); };

  return (
    <form onSubmit={(e) => { e.preventDefault(); const form = new FormData(e.currentTarget); startTransition(() => action(form)); }} className="overflow-hidden rounded-xl bg-white shadow-lift">
      <div className="space-y-6 p-5 md:p-6">
        <div>
          <label htmlFor="insured" className="mb-1.5 block text-sm font-medium">Business name</label>
          <input id="insured" name="insured" required maxLength={80} autoComplete="off" className="h-10 w-full rounded-lg border border-input bg-white px-3 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50" />
        </div>
        <div>
          <span className="mb-1.5 block text-sm font-medium" id="files-label">Documents</span>
          <label onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
            className={cn("flex cursor-pointer flex-col items-center rounded-xl border border-dashed border-input px-4 py-7 text-center transition-colors hover:border-brand hover:bg-brand-tint/50 has-focus-visible:border-brand has-focus-visible:ring-3 has-focus-visible:ring-ring/30", over && "border-brand bg-brand-tint")}>
            <Upload className="size-5 text-soft" strokeWidth={1.75} aria-hidden="true" />
            <span className="mt-2.5 text-[15px]"><span className="font-medium text-brand">Choose files</span> or drop them here</span>
            <span className="mt-0.5 text-[13px] text-soft">PDF or Excel (.xlsx), up to 6 files and 4 MB in total</span>
            <input ref={input} id="files" name="files" type="file" multiple accept=".pdf,.xlsx" aria-labelledby="files-label" className="sr-only" onChange={(e) => { if (e.target.files) add(e.target.files); }} />
          </label>
          {files.length ? (
            <ul className="mt-3 space-y-2">
              {files.map((f) => (
                <li key={f.name} className="rise flex items-center gap-3 rounded-lg bg-paper p-2 pr-1.5">
                  <FileTile name={f.name} className="size-9" />
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{f.name}</span><span className="block text-[13px] text-soft">{fileKind(f.name)}, {size(f.size)}</span></span>
                  <button type="button" onClick={() => put(files.filter((x) => x !== f))} aria-label={`Remove ${f.name}`} className="grid size-8 cursor-pointer place-items-center rounded-md text-soft transition-colors hover:bg-secondary hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"><X className="size-4" /></button>
                </li>
              ))}
            </ul>
          ) : null}
          <p className="mt-3 flex gap-2 text-[13px] leading-5 text-soft"><ShieldAlert className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" /><span><strong className="font-medium text-ink">Don&apos;t upload real client data.</strong> Google&apos;s free AI reads these files and may keep them. Iris deletes them after 30 days.</span></p>
        </div>
        <div>
          <label htmlFor="message" className="mb-1.5 block text-sm font-medium">Note <span className="font-normal text-soft">optional</span></label>
          <Textarea id="message" name="message" maxLength={4000} rows={3} placeholder="Anything the documents don't say" className="bg-white text-base" />
        </div>
        {state?.error && !pending ? <p role="alert" className="text-sm text-destructive">{state.error}</p> : null}
      </div>
      <div className="flex items-center justify-end gap-2 border-t bg-paper px-5 py-3.5 md:px-6">
        <Link href="/inbox" className={buttonVariants({ variant: "ghost", size: "lg", className: "px-4" })}>Cancel</Link>
        <Button type="submit" size="lg" className="px-4" disabled={pending}>{pending ? "Submitting" : "Submit"}</Button>
      </div>
    </form>
  );
}
