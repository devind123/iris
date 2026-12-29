export const TABS = [
  { id: "brief", name: "Brief" },
  { id: "entry", name: "Policy entry" },
  { id: "emails", name: "Emails" },
  { id: "record", name: "Record" },
] as const;
export type Tab = (typeof TABS)[number]["id"];
