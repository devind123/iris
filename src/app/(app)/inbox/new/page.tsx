import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SendOwn } from "@/components/inbox/send-own";

export const metadata: Metadata = { title: "New submission" };

export default function NewSubmissionPage() {
  return (
    <div className="mx-auto stagger max-w-[620px] px-5 py-8 md:py-12">
      <Link href="/inbox" className="mb-5 flex w-fit items-center gap-1.5 text-sm text-soft transition-colors hover:text-ink"><ArrowLeft className="size-4" />Inbox</Link>
      <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em]">New submission</h1>
      <p className="mt-2 mb-6 text-soft">Iris reads the documents, checks them against the appetite guide and assigns the file.</p>
      <SendOwn />
    </div>
  );
}
