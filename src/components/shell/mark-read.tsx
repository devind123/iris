"use client";

import { useEffect } from "react";
import { markRead } from "@/app/actions";

/** Marks what is on screen as read. It runs in the browser, so loading a page ahead of time never does. */
export function MarkRead({ message, caseId }: { message?: string; caseId?: string }) {
  useEffect(() => {
    if (message) void markRead({ message });
    else if (caseId) void markRead({ caseId });
  }, [message, caseId]);
  return null;
}
