import type { CaseData, CaseStatus, Doc } from "@/lib/types";

/* Hand-written sample submissions. Every business, broker and value is invented.
   They stand in for the agents' output until the agents are connected. */

export type Sample = {
  id: string;
  status: CaseStatus;
  minutesAgo: number;
  data: CaseData;
  email: { subject: string; body: string };
  events: { after: number; actor: string; title: string; detail?: string }[];
};

type Location = { key: string; name: string; use: string; value: number; built: number | null; roof: number | null; area: number; sprinklers: string };
const usd = (n: number) => `$${n.toLocaleString("en-US")}`;
const SHEET_COLUMNS = ["Location", "Use", "Insured value", "Built", "Roof year", "Sq ft", "Sprinklers"];

const schedule = (locations: Location[]): Doc => ({
  id: "schedule",
  name: "Schedule of locations.xlsx",
  title: "Schedule of locations and values",
  kind: "sheet",
  columns: SHEET_COLUMNS,
  rows: [
    ...locations.map((l) => ({
      key: l.key,
      cells: [l.name, l.use, usd(l.value), String(l.built ?? ""), String(l.roof ?? ""), l.area.toLocaleString("en-US"), l.sprinklers],
    })),
    { key: "total", cells: ["Total", "", usd(locations.reduce((sum, l) => sum + l.value, 0)), "", "", "", ""] },
  ],
});

const application = (insured: string, business: string, address: string, start: string, revenue: string, payroll: string, employees: string): Doc => ({
  id: "application",
  name: "Application form.pdf",
  title: "Commercial insurance application",
  kind: "form",
  sections: [
    { title: "Applicant", rows: [
      { key: "insured", label: "Named insured", value: insured },
      { key: "business", label: "Nature of business", value: business },
      { key: "address", label: "Mailing address", value: address },
      { key: "start", label: "Proposed start date", value: start },
    ] },
    { title: "General liability", rows: [
      { key: "revenue", label: "Annual revenue", value: revenue },
      { key: "payroll", label: "Annual payroll", value: payroll },
      { key: "employees", label: "Employees", value: employees },
    ] },
  ],
});

const claims = (rows: [string, string, string, string][]): Doc => ({
  id: "claims",
  name: "Claims history.pdf",
  title: "Claims history, last 5 years",
  kind: "sheet",
  columns: ["Date", "Cause", "Status", "Paid"],
  rows: rows.map((cells, i) => ({ key: `claim${i + 1}`, cells })),
});

const note = (paragraphs: string[]): Doc => ({
  id: "note",
  name: "Covering note.pdf",
  title: "Covering note",
  kind: "note",
  paragraphs: paragraphs.map((text, i) => ({ key: `p${i + 1}`, text })),
});

const cell = (key: string, column: string, where: string) => ({ doc: "schedule", key: `${key}.${SHEET_COLUMNS.indexOf(column)}`, where });
const app = (key: string, where: string) => ({ doc: "application", key, where });

const delmar: Sample = {
  id: "delmar-print-works",
  status: "ready",
  minutesAgo: 34,
  email: {
    subject: "New submission: Delmar Print Works",
    body: "Hi team,\n\nPlease find attached a new submission for Delmar Print Works, a commercial printer with three locations in Ohio. Cover is needed from March 1.\n\nHappy to answer any questions.\n\nJonah Reyes\nHalden Brokerage",
  },
  data: {
    insured: "Delmar Print Works",
    business: "Commercial printing",
    broker: { firm: "Halden Brokerage", contact: "Jonah Reyes", email: "jonah.reyes@halden.example" },
    states: "Ohio",
    locations: 3,
    tiv: 6_000_000,
    startDate: "2027-03-01",
    recommendation: { action: "quote", reason: "Inside the appetite guide, with one small claim in five years." },
    facts: [
      { label: "Business", value: "Commercial printing", note: "Accepted industry", source: app("business", "Application form") },
      { label: "Oldest roof", value: "2012, Toledo", note: "15 years old at the start date; the limit is 20", source: cell("toledo", "Roof year", "Schedule, Toledo") },
      { label: "Largest building", value: "42,000 sq ft, Dayton", note: "Has sprinklers", source: cell("dayton", "Sq ft", "Schedule, Dayton") },
      { label: "Claims, 5 years", value: "1 claim, $18,400 paid", note: "Water damage, closed", source: { doc: "claims", key: "claim1.3", where: "Claims history" } },
      { label: "Annual revenue", value: "$9,200,000", note: "Basis for general liability", source: app("revenue", "Application form") },
    ],
    gaps: [],
    entry: [
      { label: "Named insured", value: "Delmar Print Works", status: "matched", source: app("insured", "Application form") },
      { label: "Business", value: "Commercial printing", status: "matched", source: app("business", "Application form") },
      { label: "Start date", value: "Mar 1, 2027", status: "matched", source: app("start", "Application form") },
      { label: "Total insured value", value: "$6,000,000", status: "matched", source: cell("total", "Insured value", "Schedule, total") },
      { label: "Annual revenue", value: "$9,200,000", status: "matched", source: app("revenue", "Application form") },
      { label: "Annual payroll", value: "$2,600,000", status: "matched", source: app("payroll", "Application form") },
      { label: "Claims, 5 years", value: "1", status: "matched", source: { doc: "claims", key: "claim1.0", where: "Claims history" } },
    ],
    documents: [
      schedule([
        { key: "dayton", name: "Dayton, OH", use: "Print plant", value: 2_900_000, built: 1998, roof: 2018, area: 42_000, sprinklers: "Yes" },
        { key: "toledo", name: "Toledo, OH", use: "Bindery", value: 1_850_000, built: 1987, roof: 2012, area: 28_500, sprinklers: "Yes" },
        { key: "akron", name: "Akron, OH", use: "Office and storage", value: 1_250_000, built: 2004, roof: 2015, area: 19_000, sprinklers: "No" },
      ]),
      application("Delmar Print Works", "Commercial printing", "410 Foundry Street, Dayton, OH", "Mar 1, 2027", "$9,200,000", "$2,600,000", "48"),
      claims([["May 14, 2023", "Water damage, burst pipe", "Closed", "$18,400"]]),
      note(["New submission for Delmar Print Works, a commercial printer with three locations in Ohio.", "Cover from March 1.", "One water damage claim in 2023, now closed."]),
    ],
    draft: null,
    sample: true,
  },
  events: [
    { after: 0, actor: "Halden Brokerage", title: "Submission received", detail: "4 attachments" },
    { after: 2, actor: "Sample data", title: "Case prepared by hand", detail: "Stands in for the agents until they are connected" },
  ],
};

const kessler: Sample = {
  id: "kessler-machine-shop",
  status: "ready",
  minutesAgo: 71,
  email: {
    subject: "Kessler Machine Shop, please quote",
    body: "Hello,\n\nAttached is Kessler Machine Shop in Indiana: one main building and a small storage shed. We would like cover from February 15.\n\nThanks,\nNell Orchard\nOrchard Risk",
  },
  data: {
    insured: "Kessler Machine Shop",
    business: "Precision machining",
    broker: { firm: "Orchard Risk", contact: "Nell Orchard", email: "nell@orchardrisk.example" },
    states: "Indiana",
    locations: 2,
    tiv: 3_440_000,
    startDate: "2027-02-15",
    recommendation: { action: "quote", reason: "Inside the appetite guide. The one missing detail can't change that." },
    facts: [
      { label: "Business", value: "Precision machining", note: "Accepted industry", source: app("business", "Application form") },
      { label: "Main building roof", value: "2016", note: "11 years old at the start date; the limit is 20", source: cell("main", "Roof year", "Schedule, main building") },
      { label: "Claims, 5 years", value: "2 claims, $61,200 paid", note: "Both closed", source: { doc: "claims", key: "claim1.3", where: "Claims history" } },
      { label: "Annual revenue", value: "$5,100,000", note: "Basis for general liability", source: app("revenue", "Application form") },
    ],
    gaps: [
      {
        id: "shed-built",
        field: "Build year",
        subject: "Storage shed, $40k",
        result: "non_blocking",
        finding: "Every build year from 1900 to 2026 stays at quote, because building rules ignore buildings under $250k.",
        sweep: { unit: "Build year", segments: [{ from: 1900, to: 2026, outcome: "quote" }] },
      },
    ],
    entry: [
      { label: "Named insured", value: "Kessler Machine Shop", status: "matched", source: app("insured", "Application form") },
      { label: "Business", value: "Precision machining", status: "matched", source: app("business", "Application form") },
      { label: "Start date", value: "Feb 15, 2027", status: "matched", source: app("start", "Application form") },
      { label: "Total insured value", value: "$3,440,000", status: "matched", source: cell("total", "Insured value", "Schedule, total") },
      { label: "Annual revenue", value: "$5,100,000", status: "matched", source: app("revenue", "Application form") },
      { label: "Shed build year", value: null, status: "missing", source: cell("shed", "Built", "Schedule, shed") },
    ],
    documents: [
      schedule([
        { key: "main", name: "Muncie, IN", use: "Machine shop", value: 3_400_000, built: 1994, roof: 2016, area: 31_000, sprinklers: "Yes" },
        { key: "shed", name: "Muncie, IN", use: "Storage shed", value: 40_000, built: null, roof: 2019, area: 600, sprinklers: "No" },
      ]),
      application("Kessler Machine Shop", "Precision machining", "88 Tooling Road, Muncie, IN", "Feb 15, 2027", "$5,100,000", "$1,700,000", "26"),
      claims([["Aug 2, 2022", "Equipment breakdown", "Closed", "$47,800"], ["Jan 19, 2024", "Slip and fall", "Closed", "$13,400"]]),
    ],
    draft: {
      blocking: false,
      subject: "Re: Kessler Machine Shop, please quote",
      body: "Hello Nell,\n\nThank you for sending Kessler Machine Shop. It is already with an underwriter, so nothing is on hold.\n\nWhen you have a moment, could you tell us the year the storage shed in Muncie was built? We need it for the policy record.\n\nThank you,\nTarnfield Commercial Insurance",
    },
    sample: true,
  },
  events: [
    { after: 0, actor: "Orchard Risk", title: "Submission received", detail: "3 attachments" },
    { after: 2, actor: "Sample data", title: "Case prepared by hand", detail: "Stands in for the agents until they are connected" },
  ],
};

const tolland: Sample = {
  id: "tolland-furniture",
  status: "blocked",
  minutesAgo: 12,
  email: {
    subject: "New business: Tolland Furniture",
    body: "Hi,\n\nNew business for you: Tolland Furniture in Michigan, a factory and one showroom. Start date is March 10.\n\nBest,\nCarla Pike\nPike and Lowe",
  },
  data: {
    insured: "Tolland Furniture",
    business: "Furniture manufacturing",
    broker: { firm: "Pike and Lowe", contact: "Carla Pike", email: "carla@pikeandlowe.example" },
    states: "Michigan",
    locations: 2,
    tiv: 5_200_000,
    startDate: "2027-03-10",
    recommendation: null,
    facts: [
      { label: "Business", value: "Furniture manufacturing", note: "Accepted industry", source: app("business", "Application form") },
      { label: "Factory", value: "$3,900,000, built 1979", note: "The largest building on the schedule", source: cell("factory", "Insured value", "Schedule, factory") },
      { label: "Claims, 5 years", value: "1 claim, $9,750 paid", note: "Closed", source: { doc: "claims", key: "claim1.3", where: "Claims history" } },
      { label: "Annual revenue", value: "$7,800,000", note: "Basis for general liability", source: app("revenue", "Application form") },
    ],
    gaps: [
      {
        id: "factory-roof",
        field: "Roof year",
        subject: "Factory, $3.9M",
        result: "blocking",
        finding: "A roof from 2006 or earlier means refer. From 2007 on, it means quote. The answer decides the file.",
        sweep: { unit: "Roof year", segments: [{ from: 1979, to: 2006, outcome: "refer" }, { from: 2007, to: 2026, outcome: "quote" }] },
      },
    ],
    entry: [
      { label: "Named insured", value: "Tolland Furniture", status: "matched", source: app("insured", "Application form") },
      { label: "Business", value: "Furniture manufacturing", status: "matched", source: app("business", "Application form") },
      { label: "Start date", value: "Mar 10, 2027", status: "matched", source: app("start", "Application form") },
      { label: "Total insured value", value: "$5,200,000", status: "matched", source: cell("total", "Insured value", "Schedule, total") },
      { label: "Annual revenue", value: "$7,800,000", status: "matched", source: app("revenue", "Application form") },
      { label: "Factory roof year", value: null, status: "missing", source: cell("factory", "Roof year", "Schedule, factory") },
    ],
    documents: [
      schedule([
        { key: "factory", name: "Grand Rapids, MI", use: "Factory", value: 3_900_000, built: 1979, roof: null, area: 46_000, sprinklers: "Yes" },
        { key: "showroom", name: "Lansing, MI", use: "Showroom", value: 1_300_000, built: 1991, roof: 2010, area: 14_000, sprinklers: "No" },
      ]),
      application("Tolland Furniture", "Furniture manufacturing", "2100 Millrace Avenue, Grand Rapids, MI", "Mar 10, 2027", "$7,800,000", "$2,300,000", "61"),
      claims([["Oct 6, 2024", "Forklift damage to racking", "Closed", "$9,750"]]),
      note(["New business: Tolland Furniture, a factory and one showroom in Michigan.", "Start date is March 10."]),
    ],
    draft: {
      blocking: true,
      subject: "Re: New business: Tolland Furniture",
      body: "Hi Carla,\n\nThank you for sending Tolland Furniture. We need one detail before an underwriter can decide:\n\n1. What year was the factory roof in Grand Rapids last replaced?\n\nAn approximate year is fine. As soon as we have it, the file goes straight to an underwriter.\n\nThank you,\nTarnfield Commercial Insurance",
    },
    sample: true,
  },
  events: [
    { after: 0, actor: "Pike and Lowe", title: "Submission received", detail: "4 attachments" },
    { after: 2, actor: "Sample data", title: "Case prepared by hand", detail: "Stands in for the agents until they are connected" },
  ],
};

export const SAMPLES: Sample[] = [delmar, kessler, tolland];
