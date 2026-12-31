"use client";

import { Play } from "lucide-react";
import { useState, useTransition } from "react";
import { runSample } from "@/app/actions";
import { Button } from "@/components/ui/button";

export function RunLive({ sample }: { sample: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      {error ? <p role="alert" className="max-w-[46ch] text-sm text-destructive">{error}</p> : null}
      <Button variant="outline" size="lg" disabled={pending} title="Sends this email again so you can watch the agents read it. It takes from ten seconds to two minutes." onClick={() => start(async () => { const r = await runSample(sample); if (r?.error) setError(r.error); })}><Play />{pending ? "Sending" : "Run it live"}</Button>
    </>
  );
}
