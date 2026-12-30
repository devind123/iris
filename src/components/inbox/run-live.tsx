"use client";

import { Play } from "lucide-react";
import { useState, useTransition } from "react";
import { runSample } from "@/app/actions";
import { Button } from "@/components/ui/button";

export function RunLive({ sample }: { sample: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 px-5">
      <p className="max-w-[46ch] text-sm text-soft">{error ?? "Or send this email again and watch the agents read it now. It takes from ten seconds to two minutes, depending on how busy the free AI models are."}</p>
      <Button variant="outline" className="h-10 px-4" disabled={pending} onClick={() => start(async () => { const r = await runSample(sample); if (r?.error) setError(r.error); })}><Play />{pending ? "Sending" : "Run it live"}</Button>
    </div>
  );
}
