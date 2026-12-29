"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="px-5 py-20 md:px-10">
      <h1 className="text-[34px] tracking-[-0.035em]">This page didn&apos;t load</h1>
      <p className="mt-2 mb-6 text-soft">Your work is saved. Try loading the page again.</p>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
