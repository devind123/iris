import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SendOwn } from "@/components/inbox/send-own";

export const metadata: Metadata = { title: "Send your own" };

export default function NewSubmissionPage() {
  return (
    <div className="mx-auto max-w-[620px] px-5 py-8 md:py-12">
      <Link href="/inbox" className="mb-5 flex w-fit items-center gap-1.5 text-sm text-soft transition-colors hover:text-ink"><ArrowLeft className="size-4" />Inbox</Link>
      <h1 className="text-[34px] leading-[1.08] tracking-[-0.035em]">Send your own submission</h1>
      <p className="mt-3 mb-8 text-soft">Play the broker. Iris reads the files as if they had arrived by email.</p>
      <SendOwn />
    </div>
  );
}
