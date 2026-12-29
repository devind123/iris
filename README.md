# Iris

Iris prepares insurance submissions for an underwriter's decision. It is a demo for Tarnfield Commercial Insurance, a fictional client in the Lyzr challenge.

## Status

The platform works: inbox, My work, case pages, role switching, decisions, broker request approval and an append-only case record.

The case content is **sample data written by hand** and is labelled that way on screen. The rules, the gap test and the agents are not connected yet.

## Run it

```bash
pnpm install
pnpm dev
```

No setup is needed: without `DATABASE_URL`, Iris runs Postgres in-process and stores it in `.data/`.

```bash
pnpm test && pnpm typecheck && pnpm lint
```

## Assumptions

- The client gave us the authority limits ($10M, $50M) and the "refer any appetite exception" rule. Every other appetite rule is ours, written for the demo.
- A file is referred to the next level up. The CUO decides anything that reaches them.
- The inbox, outbox, policy system and property records are stand-ins. No real email is sent.
- The role switcher is for the demo and is not a security control.
- Each visitor gets a private workspace, held in a cookie.
