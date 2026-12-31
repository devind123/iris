"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

/* A broker's reply address holds a private token, so those visits are never sent. */
const withoutReplies = (event: BeforeSendEvent) => (new URL(event.url, "http://iris").pathname.startsWith("/reply/") ? null : event);

/** Counts visitors and page views in Vercel. */
export const Visits = () => <Analytics beforeSend={withoutReplies} />;
