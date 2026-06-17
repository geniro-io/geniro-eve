# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

---

## Project Overview

**Geniro Eve** is the early-stage foundation for an open-source platform for building,
running, and managing AI dev/coding agents — agents that run inside sandboxed container
runtimes, route LLM calls through a local proxy, and persist state in PostgreSQL.

It is inspired by and modeled after **Eve** — original project: **https://vercel.com/eve**.

> **Current state: scaffold.** This repository today contains the pnpm + Turbo monorepo
> skeleton, shared tooling (lint/format/commit/release), the local service stack
> (Postgres, Redis, LiteLLM), and the sandbox runtime image. The application logic
> (`apps/dev-agent`) is still being built out — it currently holds only environment
> loading; there is no running entrypoint yet. Describe and build against what is
> actually present, not the larger end-state vision.

**Tech stack**: TypeScript 6.x, Node.js 24+, pnpm + Turbo monorepo. Local services via
Docker Compose: PostgreSQL (pgvector), Redis, LiteLLM (LLM proxy).

---

## Eve reference — use the official docs, don't guess

When investigating or building anything related to **Eve** (its concepts, APIs,
behavior, data model, or how a feature is meant to work), **consult the official Eve
documentation at https://vercel.com/eve first.** Do not guess Eve's behavior or invent
APIs from memory — fetch and read the official docs (e.g. via WebFetch), confirm the
detail, then implement. If the docs don't cover something, say so explicitly rather than
filling the gap with assumptions.

The same applies to the Anthropic / Claude API: use the `claude-api` skill (or the
official Anthropic docs) for model IDs, pricing, and API behavior — never answer from
memory.

---

## Repository layout

```
geniro-eve/
├── apps/
│   └── dev-agent/            # Dev-agent app (scaffold)
│       ├── src/environments/ # Env loading (dev/prod/test) via @packages/common getEnv
│       ├── runtime.Dockerfile# Sandbox image: docker-in-docker, nix, gh, python, ctags, ripgrep
│       └── vitest*.config.ts # Unit + integration (testcontainers) test config
├── packages/
│   └── common/               # Shared utils — published as @packages/common (env parsing)
├── .docker/postgres/         # Postgres init: creates the geniro-eve + litellm databases
├── docker-compose.yml        # Local stack: litellm, postgres (pgvector), redis
├── litellm.yaml              # LiteLLM model registry (Anthropic + OpenRouter)
├── turbo.json                # Turbo task graph
└── assets/                   # Logo
```

**Path alias**: shared packages are imported as `@packages/*` (mapped to `packages/*/src`
in `tsconfig.json`). Example: `import { getEnv } from '@packages/common'`.

---

## Commands

All commands run from the **repo root** unless noted. Run `pnpm install` first.

### Daily development
```bash
pnpm install                 # Install dependencies
pnpm deps:up                 # Start local services (Postgres, Redis, LiteLLM) via Docker Compose
pnpm deps:down               # Stop local services
```

### Build, types & lint (Turbo across the workspace)
```bash
pnpm build                   # Build all packages/apps
pnpm build:tests             # Type-check test files
pnpm check-types             # tsc --noEmit across the workspace
pnpm lint                    # Lint without fixing
pnpm lint:fix                # Auto-fix lint + formatting
```

### Testing
```bash
pnpm test:unit               # Vitest unit tests (*.spec.ts)
pnpm test:integration        # Integration tests (*.int.ts) — requires Docker (testcontainers)
pnpm test:cov                # Coverage
```

- **Always use the package.json scripts** (via `pnpm` / Turbo). Don't call `vitest` / `npx vitest` directly.
- **Docker must be running for integration tests** — the setup boots ephemeral Postgres/Redis testcontainers. Unit tests don't need Docker.
- Both suites currently pass with no tests (`--passWithNoTests`); add tests as the app grows.

### Before finishing any work
```bash
pnpm full-check              # build + check-types + build:tests + lint:fix + test:unit + test:integration — must pass
```

### Commits
```bash
pnpm commit                  # Conventional commit via commitizen (type(scope): message)
```
Husky + commitlint enforce Conventional Commits; releases are cut with semantic-release.

### dev-agent app (scaffold)
The app exposes scripts wired for when it's built out (entrypoint, ORM, seeds are not
implemented yet):
```bash
pnpm --filter @geniro-eve/dev-agent start:dev        # Dev server (needs src/main.ts — not present yet)
pnpm --filter @geniro-eve/dev-agent migration:run    # MikroORM migrations (when the ORM is added)
```

---

## LiteLLM model configuration

LLM calls route through the local **LiteLLM** proxy (`http://localhost:4000`), configured
in [`litellm.yaml`](litellm.yaml). Registered models:

| `model_name`        | Provider   | Maps to                          | Key needed in `.env` |
|---------------------|------------|----------------------------------|----------------------|
| `claude-opus-4-8`   | Anthropic  | `anthropic/claude-opus-4-8`      | `ANTHROPIC_API_KEY`  |
| `claude-sonnet-4-6` | Anthropic  | `anthropic/claude-sonnet-4-6`    | `ANTHROPIC_API_KEY`  |
| `claude-haiku-4-5`  | Anthropic  | `anthropic/claude-haiku-4-5`     | `ANTHROPIC_API_KEY`  |
| `gpt-5.5`           | OpenRouter | `openrouter/openai/gpt-5.5`      | `OPENROUTER_API_KEY` |

Provider keys live in the repo-root `.env` (copy from `.env.example`). `docker compose`
reads `.env` and passes the keys into the LiteLLM container, where `litellm.yaml`
references them as `os.environ/<KEY>`.

**Anthropic model pricing is set explicitly** in `litellm.yaml` (`input_cost_per_token` /
`output_cost_per_token`) because these aliases are newer than LiteLLM's bundled price
table. Keep these in sync with current Anthropic pricing when models change.

### Gotcha — yaml changes need a restart + DB reconcile

`litellm.yaml` changes do **not** reach the running proxy until the container is restarted.
The proxy runs with `store_model_in_db: true`, so its authoritative model table lives in
Postgres — yaml additions only merge in on specific startup paths. Symptom of drift: a
model returns `totalPrice: 0` on every call because `/model/info` doesn't list it.

- Check registered models:
  `curl -s http://localhost:4000/model/info -H "Authorization: Bearer master" | jq '.data[] | {name: .model_name, in: .model_info.input_cost_per_token, out: .model_info.output_cost_per_token}'`
- Look for `in: 0, out: 0` entries — they silently produce $0.000 cost reports.
- Resync yaml → DB: `docker compose restart litellm`. If an alias still doesn't appear,
  add it via the management API (`POST /model/new`) or clear the DB model table and restart.

---

## Coding conventions

- **No `any`** — use specific types, generics, or `unknown` + type guards.
- **No inline imports** (`require()` inside functions) — all imports at the top of the file.
- **Naming**: PascalCase for classes/interfaces/enums/types; camelCase for variables/functions; PascalCase for enum members.
- **Control flow**: always use braces for `if`/`else`/`for`/`while`; `return await` async calls (so stack traces include the caller); validate inputs and return/throw early.
- **Nullability**: use `T | null` (not `T | undefined`) for nullable DB/JSON fields; `?` for truly optional properties.
- **File organization**: `*.types.ts` holds only types/interfaces/enums/constants; `*.utils.ts` holds standalone helpers; class files contain only the class.
- **Comments**: prefer code over comments; keep comments that explain *why*, drop ones that restate *what*.
- **No `// eslint-disable`** without a comment explaining why.

---

## Testing conventions

- Run tests via the package.json scripts (`pnpm test:unit`, `pnpm test:integration`) — never call the runner directly.
- **Unit tests** (`*.spec.ts`): co-located next to the source. Prefer updating an existing spec over creating a new one.
- **Integration tests** (`*.int.ts`): use testcontainers (Postgres/Redis) and require a running Docker daemon. Call services directly (no HTTP).
- **Must-fail policy**: tests must never conditionally skip on missing env/services. If a prerequisite is absent, fail with a clear error — no `it.skip` or early returns.
- **No flaky tests**: a flaky/nondeterministic test is a bug. Surface it and fix the underlying nondeterminism rather than re-running or papering over it. More generally, when any pre-existing problem surfaces mid-task, surface it and propose a fix rather than silently skipping it.
