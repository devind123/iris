# Iris

Iris prepares insurance submissions for an underwriter's decision. It is a demo for Tarnfield Commercial Insurance, a fictional client in the Lyzr challenge.

## Status

Working: the inbox, live and recorded agent runs, uploads, My work, case pages with the broker's own documents, checks and lookups for assistants, decisions, broker request approval and an append-only case record.

Not built yet: the broker's reply page, the time view and the printable record.

## The agents

- **Case agent** (`src/agents/case-agent.ts`): wakes when a submission arrives or a person answers, picks one step at a time from four tools, saves and stops. It has no tool to quote, decline or refer. Code checks every step and refuses the ones that break the rules. If the models don't answer, plain code takes the standard steps, so no submission is lost.
- **Document reader** (`reader.ts`), **broker writer** and **brief writer** (`helpers.ts`): one job and one short prompt each. A brief that contains a figure not in the file is thrown away.

New visitors see a **recorded run** of each sample: a real run saved with `pnpm record`. "Run it live" sends the same email again. Live runs are limited per visitor and per day, because the AI service is free and has daily limits.

## How a file is judged

- `src/engine/rules.ts`: the appetite guide as versioned data.
- `src/engine/assess.ts`: the gap test. For each missing or uncertain detail it tries values on both sides of every limit, in combination with the other gaps, and compares the recommendation and who decides. If nothing changes, the file moves on. If there are too many combinations to test, the gaps hold the file.
- `tests/oracle.test.ts`: checks the gap test against a slow, separate version of the rules on 10,000 random files.

## Run it

```bash
pnpm install
pnpm dev
```

No setup is needed: without `DATABASE_URL`, Iris runs Postgres in-process and stores it in `.data/`.

```bash
pnpm test && pnpm typecheck && pnpm lint
```

## Sample submissions

`samples/definitions.ts` describes nine invented submissions and their answer key. `pnpm samples` turns them into the PDFs and spreadsheets in `samples/files`, laid out differently for each of five brokers. They include a poor scan, documents that disagree, a covering note that contradicts the claims history, and hidden text that tries to give the AI orders.

## The document reader

`src/agents/reader.ts` uses free Gemini Flash-Lite models. The model finds values and points to the line each one is on; code copies, converts and checks them. A value that isn't on that line is marked uncertain and never used as a fact. Spreadsheet rows are copied by code, and the model only says which column is which. Scans are read by two models separately, and only what both agree on counts.

`pnpm evaluate` reads all nine samples with the real models and compares them with the answer key. The latest run is in `samples/results.json`. The reader was built and tuned against these same nine files, so this score says little about unfamiliar documents. It needs `GOOGLE_GENERATIVE_AI_API_KEY` in `.env.local`.

## Assumptions

- The client gave us the authority limits ($10M, $50M) and the "refer any appetite exception" rule. Every other appetite rule is ours, written for the demo, including the general liability revenue limit.
- A file is referred to the next level up. The CUO decides anything that reaches them.
- Roof age is measured in whole years at the start date. Without a start date, we test the arrival date and a year later.
- An excluded state counts whatever the building is worth. Building rules skip buildings under $250k.
- A roof can't be older than its building.
- The inbox, outbox, policy system and property records are stand-ins. No real email is sent.
- The role switcher is for the demo and is not a security control.
- Each visitor gets a private workspace, held in a cookie.
- A value found in the property records is used only after an assistant confirms it. On a scan, we also test the insured value with a hidden first digit.
