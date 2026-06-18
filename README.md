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
│       ├── agent/                 # Eve agent root (nested layout — Eve scans only here)
│       │   ├── agent.ts           #   defineAgent({ model }) — routed via LiteLLM
│       │   ├── instructions/      #   System prompt, split into ordered files (01-…06-)
│       │   └── connections/       #   External MCP servers (linear.ts — OAuth)
│       ├── environments/          # Typed env config (import-only, via #environments)
│       └── runtime.Dockerfile     # Sandbox image (docker-in-docker, nix, gh, python, …)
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
numeric prefixes (`01-`, `02-`, …) control order. This repo uses the split form.

To **share** fragments across agents, author them as importable TypeScript modules and
return them via Eve's `defineInstructions` helper from an `agent/instructions/*.ts`
file. The `#*` subpath import in `package.json` resolves `#name` to `name/index.ts`
relative to the dev-agent app root (a **barrel-folder** convention) — e.g.
`#environments` → `environments/index.ts`, `#agent/lib/shared-rules` →
`agent/lib/shared-rules/index.ts`. Relative imports *inside* such a module use explicit
`.ts` extensions (e.g. `./environment.prod.ts`): `eve dev` re-loads the agent's model
from source on every turn via Node ESM, which does **not** rewrite `.js`→`.ts`.

```ts
// agent/instructions/40-shared.ts  (shared-rules lives in agent/lib/shared-rules/index.ts)
import { defineInstructions } from 'eve/instructions';
import { sharedRules } from '#agent/lib/shared-rules';

export default defineInstructions({ markdown: sharedRules });
```

### Connections (external MCP / OpenAPI servers)

Connections wire the agent into external services it doesn't author — Eve discovers the
remote tools, surfaces them to the model, and brokers auth. They live under
`agent/connections/`; the filename is the connection name (`agent/connections/linear.ts`
→ `linear`). The model never sees a connection's URL or credentials — it finds tools via
the built-in `connection__search` and calls them as `connection__<connection>__<tool>`.

| Connection | File                          | Backing server                   | Auth |
|------------|-------------------------------|----------------------------------|------|
| `linear`   | `agent/connections/linear.ts` | Linear hosted MCP (`/mcp`, HTTP) | Self-hosted interactive OAuth — DCR + PKCE via the MCP SDK; no Vercel, no static token |

The **Linear connection** lets the manager gather full business context for a task — the
issue plus its parent/epic, project, milestone, sibling/in-progress issues, and
linked/blocking issues. Auth is **self-hosted interactive OAuth** (Eve's
`defineInteractiveAuthorization`), driven by the official MCP SDK
([`@modelcontextprotocol/sdk/client/auth`](https://github.com/modelcontextprotocol/typescript-sdk)):
Linear's MCP endpoint is itself an OAuth 2.1 server, so on first use the agent dynamically
registers a public client (DCR), surfaces a PKCE sign-in URL, and — once you approve in the
browser — Eve stores and refreshes the token (in `~/.geniro-eve/`). No Vercel Connect, no
statically registered OAuth app, and no `LINEAR_API_TOKEN`. Interactive OAuth is
user-scoped, so the session must carry a `user` principal; `agent/channels/eve.ts` supplies
one for loopback dev requests. This connection is how the agent *reads/writes* Linear —
distinct from a Linear *channel* (`agent/channels/linear.ts`), which would *trigger* the
agent via Agent Sessions (not configured here).

## LLM routing

**The Eve dev-agent routes its model calls through the LiteLLM proxy** (not the Vercel AI
Gateway). `agent/agent.ts` builds the model with `createOpenAICompatible`
(`@ai-sdk/openai-compatible`) pointed at `LITELLM_BASE_URL` (default
`http://localhost:14000/v1`), and the model id is a LiteLLM `model_name`. So the proxy must
be running (`pnpm deps:up`) for the agent to reach a model. Config is read from the
`environments` module:

| Env var            | Purpose                              | Default                      |
|--------------------|--------------------------------------|------------------------------|
| `LITELLM_BASE_URL` | LiteLLM OpenAI-compatible endpoint   | `http://localhost:14000/v1`   |
| `LITELLM_API_KEY`  | LiteLLM master/virtual key           | `master`                     |
| `MANAGER_MODEL`    | Model the manager runs on            | `claude-opus-4-8`            |

The **LiteLLM proxy** (configured in [`litellm.yaml`](litellm.yaml)) registers these
models — the provider keys go in the repo-root `.env`:

| `model_name`        | Provider   | Key needed in `.env` |
|---------------------|------------|----------------------|
| `claude-opus-4-8`   | Anthropic  | `ANTHROPIC_API_KEY`  |
| `claude-sonnet-4-6` | Anthropic  | `ANTHROPIC_API_KEY`  |
| `claude-haiku-4-5`  | Anthropic  | `ANTHROPIC_API_KEY`  |
| `gpt-5.5`           | OpenRouter | `OPENROUTER_API_KEY` |

After editing `litellm.yaml`, restart the proxy (`docker compose restart litellm`) — see
[CLAUDE.md](CLAUDE.md) for the yaml→DB reconciliation gotcha.

## License

Licensed under the [Apache License 2.0](LICENSE) with additional conditions. You can
use, modify, and redistribute the software freely, including for commercial purposes. A
commercial license is required for operating a multi-tenant SaaS. See [LICENSE](LICENSE)
for details.
