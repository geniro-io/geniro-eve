<div align="center">

<img src="assets/logo.png" alt="Geniro Eve" width="400" />

# Geniro Eve

**An open-source foundation for building and running AI dev agents.**

</div>

---

## Overview

Geniro Eve builds AI coding/dev agents on top of **Eve** — Vercel's filesystem-first
framework for durable backend AI agents that run anywhere. The agent in this repo is
authored with Eve's `defineAgent` API and run with the `eve` CLI.

- Eve product page: **https://vercel.com/eve**
- Eve documentation: **https://eve.dev/docs**

> **Status: early-stage scaffold.** This repository currently contains the monorepo
> skeleton, shared tooling, the local service stack, the sandbox runtime image, and
> one Eve agent (`apps/dev-agent`). The agent's tools, subagents, and persistence are
> still being built out — see [Repository layout](#repository-layout).

## Tech stack

- **Agent framework**: [Eve](https://eve.dev/docs) (`eve` + Vercel AI SDK)
- **Language/runtime**: TypeScript 6.x, Node.js 24+
- **Monorepo**: pnpm workspaces + Turbo
- **Local services** (Docker Compose): PostgreSQL (pgvector), Redis, LiteLLM (model proxy)
- **Tooling**: ESLint + Prettier, Husky + commitlint (Conventional Commits), semantic-release, Vitest

## Repository layout

```
geniro-eve/
├── apps/
│   └── dev-agent/                 # Eve agent (built on the `eve` framework)
│       ├── agent/                 # Eve agent root (nested layout)
│       │   ├── agent.ts           #   defineAgent({ model }) — model + config
│       │   └── instructions/      #   System prompt, split into ordered files
│       │       ├── 00-identity.md
│       │       ├── 10-inputs.md
│       │       ├── 20-workflow.md
│       │       └── 30-rules.md
│       ├── runtime.Dockerfile     # Sandbox image (docker-in-docker, nix, gh, python, …)
│       └── src/environments/      # Legacy env-loading helpers (not used by the Eve agent)
├── packages/
│   └── common/                    # Shared utilities (env parsing) — @packages/common
├── .docker/postgres/              # Postgres init (creates the geniro-eve + litellm databases)
├── docker-compose.yml             # Local service stack: litellm, postgres, redis
├── litellm.yaml                   # LiteLLM model registry (local model proxy)
└── assets/                        # Logo
```

## Quick start

```bash
# 1. Install dependencies
pnpm install

# 2. Configure provider keys
cp .env.example .env        # then fill in ANTHROPIC_API_KEY (and OPENROUTER_API_KEY)

# 3. Start the local service stack (Postgres, Redis, LiteLLM)
pnpm deps:up

# 4. Run the Eve dev-agent (dev server with hot reload)
pnpm --filter @geniro-eve/dev-agent dev      # → eve dev
```

Stop the service stack with `pnpm deps:down`.

## The Eve dev-agent

`apps/dev-agent` is an Eve agent. Eve discovers the agent from the **`agent/`**
directory (the nested layout; the folder name is fixed — `src/` is not a valid agent
root). Configuration lives in `agent/agent.ts`; the system prompt lives in
`agent/instructions/`.

### Commands (run from `apps/dev-agent`, or with `pnpm --filter @geniro-eve/dev-agent <script>`)

| Script        | Runs        | Purpose |
|---------------|-------------|---------|
| `pnpm dev`    | `eve dev`   | Development server with hot reload |
| `pnpm build`  | `eve build` | Build the agent to `.output/` |
| `pnpm start`  | `eve start` | Run a built agent |
| `pnpm deploy` | `eve deploy`| Deploy to Vercel |

### Splitting & sharing instructions

Instructions can be a single `agent/instructions.md` **or** split across an
`agent/instructions/` directory — Eve concatenates the files **sorted by filename**, so
numeric prefixes (`00-`, `10-`, …) control order. This repo uses the split form.

To **share** fragments across agents, author them as importable TypeScript modules and
return them via Eve's `defineInstructions` helper from an `agent/instructions/*.ts`
file (the `#*` subpath import in `package.json` maps `#…` to `agent/…`):

```ts
// agent/instructions/40-shared.ts
import { defineInstructions } from 'eve/instructions';
import { sharedRules } from '#lib/shared-rules';

export default defineInstructions({ markdown: sharedRules });
```

## LLM routing

Two independent LLM paths exist in this repo:

- **The Eve dev-agent** routes model calls through Eve (the Vercel AI Gateway by
  default). Its model is the handle set in `agent/agent.ts` (`model: 'anthropic/…'`).
- **The LiteLLM proxy** (`http://localhost:4000`, configured in
  [`litellm.yaml`](litellm.yaml)) is the local model-proxy service in the Docker stack.
  Registered models:

  | `model_name`        | Provider   | Key needed in `.env` |
  |---------------------|------------|----------------------|
  | `claude-opus-4-8`   | Anthropic  | `ANTHROPIC_API_KEY`  |
  | `claude-sonnet-4-6` | Anthropic  | `ANTHROPIC_API_KEY`  |
  | `claude-haiku-4-5`  | Anthropic  | `ANTHROPIC_API_KEY`  |
  | `gpt-5.5`           | OpenRouter | `OPENROUTER_API_KEY` |

  After editing `litellm.yaml`, restart the proxy (`docker compose restart litellm`) —
  see [CLAUDE.md](CLAUDE.md) for the yaml→DB reconciliation gotcha.

## License

Licensed under the [Apache License 2.0](LICENSE) with additional conditions. You can
use, modify, and redistribute the software freely, including for commercial purposes. A
commercial license is required for operating a multi-tenant SaaS. See [LICENSE](LICENSE)
for details.
