"use client";

import { ArrowRight } from "lucide-react";
import { useTransition } from "react";
import { startAs } from "@/app/actions";
import { Button } from "@/components/ui/button";

export function StartButton({ role, to, children }: { role: string; to: string; children: React.ReactNode }) {
  const [pending, start] = useTransition();
  return <Button size="lg" className="h-10 px-4" disabled={pending} onClick={() => start(() => startAs(role, to))}>{children}<ArrowRight /></Button>;
}
