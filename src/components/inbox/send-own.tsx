"use client";

import { ShieldAlert } from "lucide-react";
import { useActionState } from "react";
import { sendOwn } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export function SendOwn() {
  const [state, action, pending] = useActionState(sendOwn, null);
  return (
    <form action={action} className="space-y-6">
      <p className="flex gap-3 rounded-lg bg-muted px-4 py-3.5 text-[15px] leading-6"><ShieldAlert className="mt-0.5 size-5 shrink-0" strokeWidth={1.75} aria-hidden="true" /><span><strong className="font-medium">Use made-up files, not real client data.</strong> Google&apos;s free AI reads them and may keep them, and people there may see them.</span></p>
      <div>
        <label htmlFor="insured" className="mb-1.5 block text-sm">Business to insure</label>
        <input id="insured" name="insured" required maxLength={80} autoComplete="off" className="h-10 w-full rounded-lg border border-input bg-white px-3 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50" />
      </div>
      <div>
        <label htmlFor="files" className="mb-1.5 block text-sm">Attachments <span className="text-soft">PDF or .xlsx, up to 6 files and 4 MB together</span></label>
        <input id="files" name="files" type="file" multiple required accept=".pdf,.xlsx" className="w-full rounded-lg border border-input bg-white p-2 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5" />
      </div>
      <div>
        <label htmlFor="message" className="mb-1.5 block text-sm">Message <span className="text-soft">optional</span></label>
        <Textarea id="message" name="message" maxLength={4000} rows={4} className="bg-white text-base" />
      </div>
      {state?.error && !pending ? <p role="alert" className="text-sm text-destructive">{state.error}</p> : null}
      <Button type="submit" size="lg" className="px-4" disabled={pending}>{pending ? "Sending" : "Send to Iris"}</Button>
    </form>
  );
}
