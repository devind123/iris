import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SendOwn } from "@/components/inbox/send-own";

export const metadata: Metadata = { title: "Send your own" };

export default function NewSubmissionPage() {
  return (
    <div className="mx-auto stagger max-w-[620px] px-5 py-8 md:py-12">
      <Link href="/inbox" className="mb-5 flex w-fit items-center gap-1.5 text-sm text-soft transition-colors hover:text-ink"><ArrowLeft className="size-4" />Inbox</Link>
      <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em]">Send your own submission</h1>
      <p className="mt-3 mb-7 leading-relaxed text-soft">Test Iris with your own files. They land in the inbox as if a broker had emailed them, and Iris starts reading straight away.</p>
      <SendOwn />
    </div>
  );
}
