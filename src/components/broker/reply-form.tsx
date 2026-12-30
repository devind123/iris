"use client";

import { Check } from "lucide-react";
import * as motion from "motion/react-client";
import { useActionState } from "react";
import { replyAsBroker } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export function ReplyForm({ token, questions }: { token: string; questions: string[] }) {
  const [state, action, pending] = useActionState(replyAsBroker, null);
  if (state && "sent" in state) {
    return (
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.2, 0.7, 0.2, 1] }} className="rounded-2xl bg-white p-7 shadow-lift" role="status">
        <span className="grid size-9 place-items-center rounded-full bg-brand text-white"><Check className="size-5" /></span>
        <h2 className="mt-4 text-[24px] tracking-[-0.03em]">Thank you, that&apos;s sent</h2>
        <p className="mt-1.5 text-soft">We&apos;ll be in touch. You can close this page.</p>
      </motion.div>
    );
  }
  return (
    <form action={action} className="space-y-7 rounded-2xl bg-white p-6 shadow-lift md:p-8">
      <input type="hidden" name="token" value={token} />
      {questions.map((q, i) => (
        <div key={i}>
          <label htmlFor={`a${i}`} className="mb-2 block leading-snug">{q}</label>
          <Textarea id={`a${i}`} name="answer" rows={2} maxLength={500} className="min-h-0 bg-white text-base" />
        </div>
      ))}
      <div className="border-t pt-6">
        <label htmlFor="files" className="mb-2 block text-sm">Attach a document <span className="text-soft">optional, PDF or .xlsx</span></label>
        <input id="files" name="files" type="file" multiple accept=".pdf,.xlsx" className="w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-2" />
      </div>
      {state && "error" in state && !pending ? <p role="alert" className="text-sm text-destructive">{state.error}</p> : null}
      <Button type="submit" size="lg" className="h-11 w-full text-base" disabled={pending}>{pending ? "Sending" : "Send"}</Button>
    </form>
  );
}
