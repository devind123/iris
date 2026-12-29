import type { Metadata } from "next";
import { ReplyForm } from "@/components/broker/reply-form";
import { db } from "@/server/db";
import { createStore } from "@/server/store";

export const metadata: Metadata = { title: "A question about your submission", robots: { index: false }, referrer: "no-referrer" };

/** The agent works through the reply after the broker has been thanked. */
export const maxDuration = 300;

export default async function ReplyPage({ params }: { params: Promise<{ token: string }> }) {
  const link = await createStore(await db()).openLink((await params).token);
  const open = link && !link.expired && !link.used;
  const many = (link?.questions.length ?? 0) > 1;
  return (
    <div className="min-h-dvh bg-[linear-gradient(165deg,#8fc1f2_0%,#cfe6fa_26%,#fafaf9_58%,#fff3ee_100%)] px-5 py-10 md:py-20">
      <main className="mx-auto max-w-[600px]">
        <p className="mb-8">Tarnfield Commercial Insurance</p>
        {open ? (
          <>
            <h1 className="text-[34px] leading-[1.1] tracking-[-0.035em] text-balance md:text-[42px]">{many ? `${link.questions.length} questions` : "One question"} about {link.insured}</h1>
            <p className="mt-4 mb-8 text-ink/75">Hello {link.contact.split(" ")[0]}. Short answers are fine, and you can leave a question blank if you don&apos;t know.</p>
            <ReplyForm token={(await params).token} questions={link.questions.map((q) => q.question)} />
          </>
        ) : (
          <div className="rounded-2xl bg-white p-7 shadow-lift">
            <h1 className="text-[28px] leading-tight tracking-[-0.03em]">{link?.used ? "You have already answered" : "This link no longer works"}</h1>
            <p className="mt-2 text-soft">{link?.used ? `Thank you. We have your reply about ${link.insured}.` : "It may have expired. Reply to our email and we will help."}</p>
          </div>
        )}
      </main>
    </div>
  );
}
