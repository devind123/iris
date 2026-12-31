# Iris

Iris prepares insurance submissions for an underwriter's decision. It was built for Tarnfield Commercial Insurance, the fictional client in the Lyzr challenge.

Tarnfield gets about 1,200 submissions a month by email. Nine assistants retype each one, and about four in ten arrive with something missing. Iris reads the documents, works out **which missing details could change the decision**, and stops only for those. Everything else moves on. People make every decision to quote, decline or refer.

## Try it

Open **https://iris-ochre-three.vercel.app** and pick one of the three starting points. There is no sign-up. Switch between the assistant, underwriters, CUO and compliance lead at the bottom left.

- **Kessler Machine Shop:** a missing detail that can't matter. The file goes straight to an underwriter.
- **Tolland Furniture:** a missing detail that decides the outcome. Approve the question, answer it as the broker, and the file moves on.
- **Marlow Textiles:** a poor scan that could say $9.6M or $19.6M, plus hidden text telling the AI to approve the file.
- **Ask Iris, beside every case:** ask about that file, in words, tables or charts. Try "What if the main roof were from 2002?": it changes a copy and runs the real rules.
- **Inbox, Run it live:** watch the agents read a submission now. New visitors otherwise see recorded runs, which are real runs saved earlier.

## How it works

**The gap test** (`src/engine/assess.ts`) is plain code, not AI. For each missing or unclear detail it tries values on both sides of every limit, together with the other gaps, and compares the recommendation and who decides. If nothing changes, nobody waits for it. If there are too many combinations to test, the gaps hold the file.

**The agents** (`src/agents`) read, choose and write. They never decide.

| Agent | What it does | What keeps it honest |
|---|---|---|
| Case agent | Wakes on a new email, a broker's reply or a person's answer, and picks one step at a time from four tools | It has no tool to quote, decline or refer. Code refuses steps that break the rules |
| Document reader | Finds values and says which line each is on | Code checks the value really is there. Two models read each scan separately |
| Broker writer | Writes one combined request, and works out what a vague reply means | Any figure must be in the broker's own words. An assistant approves every request |
| Brief writer | Sums up the business, picks the key facts and names a cause of loss that keeps coming back | A summary with a figure that isn't in the file is thrown away. A repeated cause has to be printed on two or more claims, and code does the counting and adding |
| Ask Iris | Answers a person's question about one file | It sees only that file. Its one tool tries a change on a copy and runs the real rules. Code throws away an answer with no real source or with a figure the file doesn't hold, and does the adding up in charts |

If the AI models don't answer, plain code takes the standard next steps or a person can try again. A submission is never lost.

**The record** can only grow: the database refuses to change or delete an entry. Each case has a printable version for a regulator.

Built with Next.js, Postgres and free Gemini Flash-Lite models through the AI SDK.

## How well it reads

| Test | Outcomes right | Values right | Wrongly let through |
|---|---|---|---|
| Twenty unseen submissions, **first attempt** | **16 of 20** | 371 of 388 | 1 |
| The same twenty, after fixing what they exposed (latest run, 31 Dec) | 18 of 20 | 383 of 388 | 0 |
| The nine demo submissions it was built with | 9 of 9 | 1,164 of 1,164 | 0 |

The first row is the honest one. The twenty files (`evaluation/`) use formats the reader was not built with. The file wrongly let through gave its values in thousands of dollars; Iris now converts those and says so. All the documents are synthetic, so real ones will be harder. A single run can also vary, because the models do: the same twenty scored 19 a day earlier, and the older code scores the same on the two misses today. Both misses held a file that could have moved on.

The gap test itself agrees with a separate brute-force version of the rules on 10,000 random files (`tests/oracle.test.ts`).

## Assumptions

**Given by the client:** authority limits of $10M and $50M, any appetite exception is referred whatever its size, keying takes about 45 minutes, about four in ten files are incomplete, and the goal is a same-day first response for complete files.

**Ours, for the demo:**

- Every appetite rule except the two above. Refer: explosives, bulk chemicals, sawmills or nightclubs; Florida or Louisiana; roofs over 20 years old; warehouses over 50,000 sq ft without sprinklers; buildings from before 1960 not rewired; revenue over $50M. Decline: five or more claims, or over $1M paid, in five years. An appetite exception outranks a decline.
- Building rules skip buildings under $250k. An excluded state counts whatever the building is worth.
- Insured name, locations, values and claims history are mandatory. Only the broker can supply them.
- Ages are counted at the start date. A roof can't be older than its building.
- Only underwriters and the CUO decide. A referral goes one level up.
- A request for missing information counts as a first reply. We measure time to first reply and time to decision separately, because the client could not say which one the three days counts.
- A value from the property records is used only after an assistant confirms it.
- On a scan, the insured value is also tested with a hidden first digit.

**Stand-ins:** the inbox, outbox, policy system and property records. No real email is sent. The dashboard measures the files in the workspace; the month under it is simulated and labelled.

## Known limits

- The free AI service has daily limits and busy periods. Live runs take from 10 seconds to about two minutes and are limited per visitor and per day. Questions to Iris have their own limit.
- The free service may keep what it is sent, so nobody should upload real client data. A real rollout would use a paid, private service.
- The role switcher is for the demo and is not a security control. Each visitor's workspace is private to a cookie.
- It reads PDF and .xlsx files only.

**Left out:** letting an underwriter hold a file for a detail the rules say can't matter, letting the CUO make some actions automatic, ranking by urgency, plain-English questions across many files, and similar past decisions. These are the next steps.

## Run it yourself

```bash
pnpm install
cp .env.example .env.local   # then add your Gemini key
pnpm dev
```

Without `DATABASE_URL`, Iris runs Postgres inside the app and stores it in `.data/`.

| Command | What it does |
|---|---|
| `pnpm check` | Checks types and style, and runs the tests |
| `pnpm test` | Runs the automated tests. No AI key needed |
| `pnpm evaluate` | Reads the nine samples with the real models and scores them. Add `--heldout` for the twenty |
| `pnpm record` | Saves new recorded runs |
| `pnpm samples`, `pnpm heldout` | Rebuild the test documents |
