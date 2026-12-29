"use client";

import { useActionState } from "react";
import { sendOwn } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export function SendOwn() {
  const [state, action, pending] = useActionState(sendOwn, null);
  return (
    <form action={action} className="space-y-6">
      <p className="rounded-lg border border-input bg-white p-4"><strong className="font-medium">Don&apos;t upload real client data.</strong> This demo uses a free AI service that may keep what it is sent, and people there may read it.</p>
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
