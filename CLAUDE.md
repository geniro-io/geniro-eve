# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

---

## Project Overview

**Geniro Eve** builds AI dev/coding agents on top of **Eve** — Vercel's filesystem-first
framework for durable backend AI agents. `apps/dev-agent` is an Eve agent (authored with
`defineAgent`, run with the `eve` CLI).

- Eve product page: **https://vercel.com/eve**
- Eve docs: **https://eve.dev/docs**

> **Current state: scaffold.** This repository contains the pnpm + Turbo monorepo
> skeleton, shared tooling (lint/format/commit/release), the local service stack
> (Postgres, Redis, LiteLLM), the sandbox runtime image, and one Eve agent
> (`apps/dev-agent`) with a model + split instructions. Its tools, subagents, and
> persistence are still being built out. Describe and build against what is actually
> present, not the larger end-state vision.

**Tech stack**: Eve (`eve` + Vercel AI SDK), TypeScript 6.x, Node.js 24+, pnpm + Turbo
monorepo. Local services via Docker Compose: PostgreSQL (pgvector), Redis, LiteLLM.

---

## Eve reference — use the official docs, don't guess

When investigating or building anything related to **Eve** (its concepts, APIs,
behavior, data model, or how a feature is meant to work), **consult the official Eve
documentation first — https://eve.dev/docs (product page: https://vercel.com/eve).** Do
not guess Eve's behavior or invent APIs from memory — fetch and read the official docs
(e.g. via WebFetch), confirm the detail, then implement. The installed package's type
definitions and `pnpm --filter @geniro-eve/dev-agent exec eve info` are authoritative for
the exact installed version. If the docs don't cover something, say so explicitly rather
than filling the gap with assumptions.

The same applies to the Anthropic / Claude API: use the `claude-api` skill (or the
official Anthropic docs) for model IDs, pricing, and API behavior — never answer from
memory.

---

## Repository layout

```
geniro-eve/
├── apps/
│   └── dev-agent/            # Eve agent (built on `eve`)
│       ├── agent/            # Eve agent root (nested layout, fixed name; Eve scans only here)
│       │   ├── agent.ts      #   defineAgent({ model }) — routed via LiteLLM
│       │   ├── instructions/ #   System prompt split into ordered files (01-, 02-, …)
│       │   ├── connections/  #   External MCP/OpenAPI servers (linear.ts — self-hosted OAuth)
│       │   ├── channels/     #   HTTP channel auth (eve.ts — loopback user principal for OAuth)
│       │   └── lib/          #   Import-only helpers (linear-oauth/ — OAuth token store)
│       ├── environments/     # Typed env config (import-only; via #environments) — app root, outside agent/
│       └── runtime.Dockerfile# Sandbox image: docker-in-docker, nix, gh, python, ctags, ripgrep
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

## Eve agent structure & instructions

`apps/dev-agent` follows Eve's filesystem conventions:

- **Agent root**: the **`agent/`** directory (Eve's *nested* layout). The directory name
  is **fixed** — Eve resolves the agent root only at `<app>/agent/` (nested) or at the
  app root itself (flat). `src/` is **not** a valid agent root, so the agent lives in
  `agent/`. (Putting it in `src/` makes `eve build` fail with "Could not resolve an Eve
  agent root".)
- **Configuration**: `agent/agent.ts` — `defineAgent({ model, … })`. This agent routes
  its model through the **local LiteLLM proxy** (OpenAI-compatible, host `:14000`) rather than
  the Vercel AI Gateway: the model is built with `createOpenAICompatible` from
  `@ai-sdk/openai-compatible` pointed at LiteLLM, and the model id is a LiteLLM
  `model_name` (e.g. `claude-opus-4-8`). Because it bypasses the Gateway, `defineAgent`
  also sets `modelContextWindowTokens` (Eve can't look up the window for a non-Gateway
  model, and compaction needs it). Config comes from the `environments` module
  (`LITELLM_BASE_URL` / `LITELLM_API_KEY` / `MANAGER_MODEL`), never `process.env` directly.
- **Instructions (system prompt)**: either a single `agent/instructions.md` or an
  `agent/instructions/` directory of `.md`/`.ts` files. Directory files are concatenated
  **sorted by filename**, so numeric prefixes (`01-`, `02-`, …) control order. This repo
  uses the split directory form.
- **Sharing instructions across agents**: author shared fragments as TS modules and
  return them via `defineInstructions({ markdown })` from `eve/instructions` inside an
  `agent/instructions/*.ts` file. The `#*` subpath import in `package.json` resolves
  `#name` → `name/index.ts` relative to the **dev-agent app root** (barrel-folder
  convention): `#environments` → `environments/index.ts`, `#agent/lib/x` →
  `agent/lib/x/index.ts`. Relative imports *inside* such a module use explicit `.ts`
  extensions (e.g. `./environment.prod.ts`) — `eve dev` re-instantiates the non-Gateway
  model from source each turn via Node ESM, which does not rewrite `.js`→`.ts`.

Verify the resolved layout with `pnpm --filter @geniro-eve/dev-agent exec eve info`
(prints agent root, layout, and discovered instructions).

> **Eve ↔ `ai` version coupling**: `eve` pins an exact peer dependency on the `ai`
> package (e.g. eve@0.9.5 → `ai@7.0.0-beta.178`). A mismatched `ai` version makes
> `eve build` fail with `MISSING_EXPORT` errors. When bumping `eve`, match `ai` to its
> peer (check `node_modules/eve/package.json` → `peerDependencies.ai`).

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

### dev-agent (Eve agent)
Driven by the `eve` CLI (run from `apps/dev-agent`, or with `--filter @geniro-eve/dev-agent`):
```bash
pnpm --filter @geniro-eve/dev-agent dev      # eve dev    — dev server, hot reload
pnpm --filter @geniro-eve/dev-agent build    # eve build  — build to .output/
pnpm --filter @geniro-eve/dev-agent start    # eve start  — run a built agent
pnpm --filter @geniro-eve/dev-agent deploy   # eve deploy — deploy to Vercel
```
The MikroORM `migration:*` / `seed:*` scripts are scaffolded for task-state persistence
and require the ORM dependency + config before they work.

---

## LiteLLM model configuration

**The Eve dev-agent routes its LLM calls through the LiteLLM proxy** (`agent/agent.ts`
uses `createOpenAICompatible` pointed at `LITELLM_BASE_URL`, default
`http://localhost:14000/v1`). So the proxy below is in the request path for the agent, not
just an aux service — it must be running (`pnpm deps:up`) for the agent to reach a model.
LiteLLM is configured in [`litellm.yaml`](litellm.yaml). Registered models:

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
  `curl -s http://localhost:14000/model/info -H "Authorization: Bearer master" | jq '.data[] | {name: .model_name, in: .model_info.input_cost_per_token, out: .model_info.output_cost_per_token}'`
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

Project-specific rules live in [`.claude/rules/`](.claude/rules/) — e.g.
environment access (read config via the `environments` module, never `process.env`)
and tests-for-new-functionality.

---

## Testing conventions

- Run tests via the package.json scripts (`pnpm test:unit`, `pnpm test:integration`) — never call the runner directly.
- **Unit tests** (`*.spec.ts`): co-located next to the source. Prefer updating an existing spec over creating a new one.
- **Integration tests** (`*.int.ts`): use testcontainers (Postgres/Redis) and require a running Docker daemon. Call services directly (no HTTP).
- **Must-fail policy**: tests must never conditionally skip on missing env/services. If a prerequisite is absent, fail with a clear error — no `it.skip` or early returns.
- **No flaky tests**: a flaky/nondeterministic test is a bug. Surface it and fix the underlying nondeterminism rather than re-running or papering over it. More generally, when any pre-existing problem surfaces mid-task, surface it and propose a fix rather than silently skipping it.
